import { and, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { usageEvents, budgets, auditLog } from "@/lib/db/schema";
import { scoped, type Actor } from "@/lib/governance/rbac";

export interface RoiSummary {
  itemsProcessed: number;
  automatedPct: number;
  hoursSaved: number;
  valueBrl: number;
  llmCostUsd: number;
  byDepartment: Array<{
    department: string;
    items: number;
    hoursSaved: number;
    costUsd: number;
    spendUsd: number;
    budgetUsd: number | null;
    budgetStatus: "ok" | "alerta" | "estourado" | null;
  }>;
  costPerAutomatedItemBrl: number | null;
  manualCostPerItemBrl: number | null;
  savingsPerItemBrl: number | null;
  anomalies: string[];
}

const HOURLY_BRL = 85;
const PERIODS = 4;

export async function summarizeRoi(
  db: Db,
  actor: Actor,
  range: { from: Date; to: Date },
  opts: { hourlyBrl?: number } = {},
): Promise<RoiSummary> {
  scoped(actor, actor.orgId);
  const hourly = opts.hourlyBrl ?? HOURLY_BRL;
  const rows = await db
    .select()
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.orgId, actor.orgId),
        gte(usageEvents.createdAt, range.from),
        lte(usageEvents.createdAt, range.to),
      ),
    );

  const auto = rows.filter((r) => r.kind === "automation");
  const llm = rows.filter((r) => r.kind === "llm");
  const itemsProcessed = auto.reduce((s, r) => s + (r.items ?? 0), 0);
  const totalItems = itemsProcessed;
  const automatedItems = totalItems; // automation events only record automated items
  const minutesSaved = auto.reduce((s, r) => s + Number(r.minutesSaved ?? 0), 0);
  const hoursSaved = minutesSaved / 60;
  const llmCostUsd = llm.reduce((s, r) => s + Number(r.costUsd ?? 0), 0);

  const deptMap = new Map<string, { items: number; minutes: number; cost: number }>();
  for (const r of auto) {
    const d = r.department ?? "Geral";
    const cur = deptMap.get(d) ?? { items: 0, minutes: 0, cost: 0 };
    cur.items += r.items ?? 0;
    cur.minutes += Number(r.minutesSaved ?? 0);
    deptMap.set(d, cur);
  }
  for (const r of llm) {
    const d = r.department ?? "Geral";
    const cur = deptMap.get(d) ?? { items: 0, minutes: 0, cost: 0 };
    cur.cost += Number(r.costUsd ?? 0);
    deptMap.set(d, cur);
  }
  const budgetRows = await db
    .select()
    .from(budgets)
    .where(eq(budgets.orgId, actor.orgId));
  const budgetByDept = new Map(budgetRows.map((b) => [b.department, b]));
  const byDepartment = [...deptMap.entries()].map(([department, v]) => {
    const b = budgetByDept.get(department);
    const limit = b ? Number(b.monthlyLimitUsd) : null;
    let budgetStatus: "ok" | "alerta" | "estourado" | null = null;
    if (limit !== null) {
      const pct = (v.cost / limit) * 100;
      budgetStatus = pct >= 100 ? "estourado" : pct >= (b?.alertPct ?? 80) ? "alerta" : "ok";
    }
    return {
      department,
      items: v.items,
      hoursSaved: v.minutes / 60,
      costUsd: v.cost,
      spendUsd: v.cost,
      budgetUsd: limit,
      budgetStatus,
    };
  });

  // One budget.alert audit per department per month (idempotent).
  const monthStart = new Date(range.to.getFullYear(), range.to.getMonth(), 1);
  for (const d of byDepartment) {
    if (d.budgetStatus !== "alerta" && d.budgetStatus !== "estourado") continue;
    const [existing] = await db
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(
        and(
          eq(auditLog.orgId, actor.orgId),
          eq(auditLog.action, "budget.alert"),
          eq(auditLog.target, d.department),
          gte(auditLog.createdAt, monthStart),
        ),
      )
      .limit(1);
    if (existing) continue;
    await db.insert(auditLog).values({
      orgId: actor.orgId,
      actorId: "system",
      actorType: "system",
      action: "budget.alert",
      target: d.department,
      details: {
        rationale: `Departamento ${d.department} em status "${d.budgetStatus}": gasto US$${d.spendUsd.toFixed(2)} de US$${d.budgetUsd?.toFixed(2)} no período.`,
        spendUsd: d.spendUsd,
        budgetUsd: d.budgetUsd,
        status: d.budgetStatus,
      },
    });
  }

  const usdBrl = Number(process.env.USD_BRL) || 5.5;
  const costPerAutomatedItemBrl =
    itemsProcessed > 0 ? (llmCostUsd * usdBrl) / itemsProcessed : null;
  const manualCostPerItemBrl =
    itemsProcessed > 0 ? (minutesSaved / itemsProcessed / 60) * hourly : null;
  const savingsPerItemBrl =
    costPerAutomatedItemBrl !== null && manualCostPerItemBrl !== null
      ? manualCostPerItemBrl - costPerAutomatedItemBrl
      : null;

  // Anomaly: department LLM spend this period > 2x its trailing 4-period average.
  const anomalies: string[] = [];
  const span = range.to.getTime() - range.from.getTime();
  const histFrom = new Date(range.from.getTime() - span * PERIODS);
  const hist = await db
    .select({
      department: usageEvents.department,
      total: sql<string>`coalesce(sum(${usageEvents.costUsd}), 0)`,
    })
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.orgId, actor.orgId),
        eq(usageEvents.kind, "llm"),
        gte(usageEvents.createdAt, histFrom),
        lt(usageEvents.createdAt, range.from),
      ),
    )
    .groupBy(usageEvents.department);
  const histAvg = new Map(
    hist.map((h) => [h.department ?? "Geral", Number(h.total) / PERIODS]),
  );
  const curSpend = new Map<string, number>();
  for (const r of llm) {
    const d = r.department ?? "Geral";
    curSpend.set(d, (curSpend.get(d) ?? 0) + Number(r.costUsd ?? 0));
  }
  for (const [dept, spend] of curSpend) {
    const avg = histAvg.get(dept) ?? 0;
    if (avg > 0 && spend > 2 * avg) {
      anomalies.push(
        `department ${dept} LLM spend $${spend.toFixed(2)} > 2x trailing average $${avg.toFixed(2)}`,
      );
    }
  }

  return {
    itemsProcessed,
    automatedPct: totalItems ? (automatedItems / totalItems) * 100 : 0,
    hoursSaved,
    valueBrl: hoursSaved * hourly,
    llmCostUsd,
    byDepartment,
    costPerAutomatedItemBrl,
    manualCostPerItemBrl,
    savingsPerItemBrl,
    anomalies,
  };
}
