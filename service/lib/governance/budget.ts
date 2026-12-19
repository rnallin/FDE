import { and, eq, gte, ne, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { budgets, usageEvents } from "@/lib/db/schema";

/**
 * LLM budgets (AGENTS.md rule 9). The "Geral" budget caps the whole
 * organization; any other department caps its own calls. While the platform pays
 * for the calls, its own cap also applies: an org can set a lower "Geral"
 * budget, never a higher one. With the org's own key, only its budgets count.
 * Anyone can sign up, so a second ceiling covers all organizations together.
 */
export const ORG_WIDE = "Geral";
export const DEFAULT_PLATFORM_CAP_USD = 20;
export const DEFAULT_PLATFORM_TOTAL_USD = 200;

export type BudgetState = "ok" | "alerta" | "estourado";

export interface BudgetStatus {
  department: string;
  limitUsd: number;
  spendUsd: number;
  pct: number;
  status: BudgetState;
  /** True when the limit is the platform's cap, not a choice of the org. */
  isPlatformCap: boolean;
}

export class BudgetExceededError extends Error {
  constructor(readonly budget: BudgetStatus) {
    super(
      `Orçamento mensal de LLM atingido (${budget.department}): US$ ${budget.spendUsd.toFixed(2)} de US$ ${budget.limitUsd.toFixed(2)}. ${
        budget.isPlatformCap
          ? "É o teto da plataforma: cadastre a chave de modelo da sua empresa em Modelos ou espere o próximo mês."
          : "Aumente o limite em ROI → Orçamentos ou espere o próximo mês."
      }`,
    );
    this.name = "BudgetExceededError";
  }
}

/** All organizations together reached what the platform pays per month. */
export class PlatformCapError extends BudgetExceededError {
  constructor() {
    super({
      department: "Plataforma",
      limitUsd: 0,
      spendUsd: 0,
      pct: 100,
      status: "estourado",
      isPlatformCap: true,
    });
    // the totals belong to the operator, not to a customer
    this.message =
      "O limite mensal de IA da plataforma foi atingido. Cadastre a chave de modelo da sua empresa em Modelos ou espere o próximo mês.";
    this.name = "PlatformCapError";
  }
}

/** First instant of the UTC month. */
export function monthStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

function usdFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  const n = raw ? Number(raw) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

async function assertPlatformCap(db: Db, since: Date, reservationId?: string): Promise<void> {
  // the only sum across organizations: it decides yes or no and is never returned
  const [row] = await db
    .select({ total: sql<string>`coalesce(sum(${usageEvents.costUsd}), 0)` })
    .from(usageEvents)
    .where(
      and(
        eq(usageEvents.platformBilled, true),
        gte(usageEvents.createdAt, since),
        reservationId ? ne(usageEvents.id, reservationId) : undefined,
      ),
    );
  const ceiling = usdFromEnv("LLM_PLATFORM_TOTAL_USD", DEFAULT_PLATFORM_TOTAL_USD);
  const total = Number(row.total);
  if (total >= ceiling * 0.8 && total < ceiling) {
    console.warn("[budget] platform spend above 80% of LLM_PLATFORM_TOTAL_USD");
  }
  if (total >= ceiling) {
    console.error("[budget] monthly platform ceiling reached (LLM_PLATFORM_TOTAL_USD)");
    throw new PlatformCapError();
  }
}

/** Month-to-date LLM spend against every budget that applies to the org. */
export async function budgetStatuses(
  db: Db,
  orgId: string,
  opts: { now?: Date; platformBilled?: boolean; reservationId?: string } = {},
): Promise<BudgetStatus[]> {
  const since = monthStart(opts.now ?? new Date());
  const [spend, rows] = await Promise.all([
    db
      .select({
        department: usageEvents.department,
        total: sql<string>`coalesce(sum(${usageEvents.costUsd}), 0)`,
      })
      .from(usageEvents)
      .where(
        and(
          eq(usageEvents.orgId, orgId),
          eq(usageEvents.kind, "llm"),
          gte(usageEvents.createdAt, since),
          opts.reservationId ? ne(usageEvents.id, opts.reservationId) : undefined,
        ),
      )
      .groupBy(usageEvents.department),
    db.select().from(budgets).where(eq(budgets.orgId, orgId)),
  ]);
  const byDept = new Map(spend.map((s) => [s.department ?? ORG_WIDE, Number(s.total)]));
  const total = spend.reduce((sum, s) => sum + Number(s.total), 0);
  const limits = rows.map((b) => ({
    department: b.department,
    limitUsd: Number(b.monthlyLimitUsd),
    alertPct: b.alertPct,
    isPlatformCap: false,
  }));
  if (opts.platformBilled) {
    const cap = usdFromEnv("LLM_MONTHLY_CAP_USD", DEFAULT_PLATFORM_CAP_USD);
    const own = limits.find((l) => l.department === ORG_WIDE);
    if (!own) {
      limits.push({ department: ORG_WIDE, limitUsd: cap, alertPct: 80, isPlatformCap: true });
    } else if (own.limitUsd > cap) {
      own.limitUsd = cap;
      own.isPlatformCap = true;
    }
  }
  return limits.map(({ alertPct, ...l }) => {
    const spendUsd = l.department === ORG_WIDE ? total : (byDept.get(l.department) ?? 0);
    // a zero limit means "no model calls", so it is already used up
    const pct = l.limitUsd > 0 ? (spendUsd / l.limitUsd) * 100 : 100;
    return {
      ...l,
      spendUsd,
      pct,
      status: pct >= 100 ? "estourado" : pct >= alertPct ? "alerta" : "ok",
    };
  });
}

/**
 * Called before every paid model call. The caller first records its own estimated
 * cost (`reservationId`), which does not count against itself but does count for
 * every parallel call. So the limit can be passed by one call at most.
 */
export async function assertWithinBudget(
  db: Db,
  orgId: string,
  opts: {
    department?: string;
    platformBilled?: boolean;
    now?: Date;
    reservationId?: string;
  } = {},
): Promise<void> {
  const statuses = await budgetStatuses(db, orgId, opts);
  const hit = statuses.find(
    (b) =>
      b.status === "estourado" &&
      (b.department === ORG_WIDE || b.department === opts.department),
  );
  if (hit) throw new BudgetExceededError(hit);
  if (opts.platformBilled) {
    await assertPlatformCap(db, monthStart(opts.now ?? new Date()), opts.reservationId);
  }
}
