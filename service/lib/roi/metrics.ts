import { and, eq, gte, lt, lte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { usageEvents, auditLog } from "@/lib/db/schema";
import { scoped, type Actor } from "@/lib/governance/rbac";
import { budgetStatuses, monthStart } from "@/lib/governance/budget";
import { resolveHourlyCost, type HourlyCost } from "./hourly";

export interface RoiSummary {
  itemsProcessed: number;
  /** Share of the received items closed without a person; null before any test. */
  automatedPct: number | null;
  hoursSaved: number;
  valueBrl: number;
  /** Hourly cost behind valueBrl, with its source (rule 5). */
  hourlyCost: HourlyCost;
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
  /** Manual cost freed per item, before the platform fee and human oversight. */
  grossPerItemBrl: number | null;
  /** Exchange rate behind the model cost in R$, with its source. */
  usdBrl: { value: number; source: string };
  anomalies: string[];
}

const PERIODS = 4;

/** Central Bank PTAX, selling rate of 18 Dec 2026 (olinda.bcb.gov.br/olinda/servico/PTAX). */
const DEFAULT_USD_BRL = { value: 5.6807, source: "PTAX de venda do Banco Central em 18/12/2026" };

function usdBrlRate(): RoiSummary["usdBrl"] {
  const value = Number(process.env.USD_BRL);
  return value > 0 ? { value, source: "configuração USD_BRL" } : DEFAULT_USD_BRL;
}

/**
 * Each audit replays the same customer history through the automation. Adding
 * the replays up would count the same items once per audit, so only the latest
 * one of each automation is used.
 */
function latestReplays<T extends { model: string | null; createdAt: Date }>(events: T[]): T[] {
  const latest = new Map<string | null, T>();
  for (const e of events) {
    const seen = latest.get(e.model);
    if (!seen || e.createdAt > seen.createdAt) latest.set(e.model, e);
  }
  return [...latest.values()];
}

export async function summarizeRoi(
  db: Db,
  actor: Actor,
  range: { from: Date; to: Date },
): Promise<RoiSummary> {
  scoped(actor, actor.orgId);
  const hourlyCost = await resolveHourlyCost(db, actor.orgId);
  const hourly = hourlyCost.valueBrl;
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

  const auto = latestReplays(rows.filter((r) => r.kind === "automation"));
  const llm = rows.filter((r) => r.kind === "llm");
  const itemsProcessed = auto.reduce((s, r) => s + (r.items ?? 0), 0);
  const measured = auto.filter((r) => r.itemsReceived);
  const received = measured.reduce((s, r) => s + r.itemsReceived!, 0);
  const closed = measured.reduce((s, r) => s + (r.items ?? 0), 0);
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
  // Budgets run on the calendar month, the same window that blocks model calls.
  const budgetByDept = new Map(
    (await budgetStatuses(db, actor.orgId, { now: range.to })).map((b) => [b.department, b]),
  );
  const byDepartment = [...deptMap.entries()].map(([department, v]) => {
    const b = budgetByDept.get(department);
    return {
      department,
      items: v.items,
      hoursSaved: v.minutes / 60,
      costUsd: v.cost,
      spendUsd: b?.spendUsd ?? v.cost,
      budgetUsd: b?.limitUsd ?? null,
      budgetStatus: b?.status ?? null,
    };
  });

  // One budget.alert audit per department per month (idempotent).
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
          gte(auditLog.createdAt, monthStart(range.to)),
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

  const usdBrl = usdBrlRate();
  const costPerAutomatedItemBrl =
    itemsProcessed > 0 ? (llmCostUsd * usdBrl.value) / itemsProcessed : null;
  const manualCostPerItemBrl =
    itemsProcessed > 0 ? (minutesSaved / itemsProcessed / 60) * hourly : null;
  const grossPerItemBrl =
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
        `${dept}: gasto de LLM de US$ ${spend.toFixed(2)}, mais que o dobro da média dos ${PERIODS} períodos anteriores (US$ ${avg.toFixed(2)})`,
      );
    }
  }

  return {
    itemsProcessed,
    automatedPct: received ? (closed / received) * 100 : null,
    hoursSaved,
    valueBrl: hoursSaved * hourly,
    hourlyCost,
    llmCostUsd,
    byDepartment,
    costPerAutomatedItemBrl,
    manualCostPerItemBrl,
    grossPerItemBrl,
    usdBrl,
    anomalies,
  };
}
