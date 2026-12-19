/**
 * Bottleneck costing and ROI in three scenarios (conservative / base / optimistic).
 *
 * TypeScript port of the plugin scripts
 * `plugin/skills/bottleneck-costing/scripts/cost_model.py` and
 * `plugin/skills/roi-multiplier/scripts/roi.py`. Keep both in sync: the parity
 * test in `tests/scenarios.test.ts` runs the Python scripts on the same input.
 *
 * Numbers come from code, never from a model (AGENTS.md rule 6). Every value
 * carries its sources and a range (rule 5).
 */
import { pyRound } from "./round";

export const SCENARIOS = ["conservative", "base", "optimistic"] as const;
export type Scenario = (typeof SCENARIOS)[number];
export type Ranged = number | Record<Scenario, number>;
export type ByScenario<T> = Record<Scenario, T>;

export type BottleneckType =
  | "labor"
  | "rework"
  | "working_capital"
  | "errors"
  | "lost_revenue"
  | "fixed";

export const FORMULAS: Record<BottleneckType, string> = {
  labor: "volume/mês × min/unidade ÷ 60 × custo-hora × 12",
  rework: "volume/mês × taxa de loop × min/loop ÷ 60 × custo-hora × 12",
  working_capital:
    "dias excedentes × receita anual ÷ 365 × custo de capital anual",
  errors: "eventos/mês × custo por evento × 12",
  lost_revenue: "oportunidades/ano × gap de perda × ticket médio × margem bruta",
  fixed: "custo anual direto",
};

export interface BottleneckInput {
  id: string;
  name?: string;
  type: BottleneckType;
  params: Record<string, Ranged>;
  /** param name → where the number came from. */
  sources?: Record<string, string>;
}

export interface BottleneckCost {
  id: string;
  name: string;
  type: BottleneckType;
  formula: string;
  annualCostBrl: ByScenario<number>;
  sources: Record<string, string>;
  warning: string | null;
}

export interface CostModelResult {
  bottlenecks: BottleneckCost[];
  totalAnnualCostBrl: ByScenario<number>;
}

const round = pyRound;

export function pick(value: Ranged | undefined, s: Scenario): number {
  if (value === undefined) return 0;
  if (typeof value === "number") return value;
  if (!(s in value)) throw new Error(`missing scenario '${s}'`);
  return Number(value[s]);
}

function required(params: Record<string, Ranged>, key: string, s: Scenario) {
  if (!(key in params)) throw new Error(`missing param '${key}'`);
  return pick(params[key], s);
}

export function hourlyCost(params: Record<string, Ranged>, s: Scenario): number {
  if ("hourly_cost_brl" in params) return pick(params.hourly_cost_brl, s);
  if ("monthly_salary_brl" in params) {
    const salary = pick(params.monthly_salary_brl, s);
    const charges =
      "charges_rate" in params ? pick(params.charges_rate, s) : 0.8;
    const hours =
      "productive_hours_month" in params
        ? pick(params.productive_hours_month, s)
        : 160;
    if (hours <= 0) throw new Error("productive_hours_month must be > 0");
    return (salary * (1 + charges)) / hours;
  }
  throw new Error("labor/rework needs hourly_cost_brl or monthly_salary_brl");
}

export function annualCost(
  type: BottleneckType,
  params: Record<string, Ranged>,
  s: Scenario,
): number {
  const p = (k: string) => required(params, k, s);
  switch (type) {
    case "labor":
      return ((p("volume_per_month") * p("minutes_per_unit")) / 60) *
        hourlyCost(params, s) * 12;
    case "rework":
      return ((p("volume_per_month") * p("loop_rate") * p("minutes_per_loop")) / 60) *
        hourlyCost(params, s) * 12;
    case "working_capital":
      return ((p("excess_days") * p("annual_revenue_brl")) / 365) *
        p("annual_cost_of_capital");
    case "errors":
      return p("events_per_month") * p("cost_per_event_brl") * 12;
    case "lost_revenue":
      return p("opportunities_per_year") * p("loss_rate_gap") *
        p("average_ticket_brl") * p("gross_margin");
    case "fixed":
      return p("annual_cost_brl");
    default:
      throw new Error(`unknown type '${String(type)}'`);
  }
}

export function costModel(bottlenecks: BottleneckInput[]): CostModelResult {
  const totals: ByScenario<number> = { conservative: 0, base: 0, optimistic: 0 };
  const rows: BottleneckCost[] = bottlenecks.map((b) => {
    const costs = {} as ByScenario<number>;
    for (const s of SCENARIOS) {
      costs[s] = round(annualCost(b.type, b.params, s), 2);
      totals[s] += costs[s];
    }
    const ordered =
      costs.conservative <= costs.base && costs.base <= costs.optimistic;
    return {
      id: b.id,
      name: b.name ?? b.id,
      type: b.type,
      formula: FORMULAS[b.type],
      annualCostBrl: costs,
      sources: b.sources ?? {},
      warning: ordered
        ? null
        : "cenários fora de ordem (esperado conservador ≤ base ≤ otimista)",
    };
  });
  return {
    bottlenecks: rows,
    totalAnnualCostBrl: {
      conservative: round(totals.conservative, 2),
      base: round(totals.base, 2),
      optimistic: round(totals.optimistic, 2),
    },
  };
}

// ---------------- ROI ----------------

export interface RoiCase {
  annualBottleneckCostBrl: Ranged;
  captureRate: Ranged;
  costs?: {
    oneTimeBrl?: Ranged;
    subscriptionBrlMonth?: Ranged;
    itemsPerMonth?: Ranged;
    modelCostBrlPerItem?: Ranged;
    oversightMinutesPerMonth?: Ranged;
    oversightHourlyBrl?: Ranged;
    otherRecurringBrlMonth?: Ranged;
  };
  beforeAfter?: Record<string, { before: number; after: number }>;
}

export interface RoiScenario {
  benefitBrl: number;
  recurringCostBrl: number;
  oneTimeBrl: number;
  netAnnualBrl: number;
  roiYear1: number | null;
  multiple: number | null;
  paybackMonths: number | null;
}

export interface RoiResult {
  scenarios: ByScenario<RoiScenario>;
  operationalMultipliers: Record<
    string,
    { before: number; after: number; factor: number }
  >;
  /** True when even the conservative scenario does not pay for itself. */
  conservativeLoses: boolean;
  /** Problems with the input that make the result unfit to publish. */
  warnings: string[];
}

/** Exceptions, oversight and new cases always remain: no scenario captures more. */
export const MAX_CAPTURE = 0.8;

function roiWarnings(c: RoiCase): string[] {
  const captures = SCENARIOS.map((s) => pick(c.captureRate, s));
  if (captures.some((v) => !(v >= 0 && v <= 1))) {
    throw new Error("capture_rate must be between 0 and 1");
  }
  const out: string[] = [];
  if (captures.some((v) => v > MAX_CAPTURE)) {
    out.push("taxa de captura acima de 0,8: exceções e supervisão sempre sobram");
  }
  if (captures[0] > captures[1] || captures[1] > captures[2]) {
    out.push("taxas de captura fora de ordem (esperado conservador ≤ base ≤ otimista)");
  }
  const missing = [
    [c.costs?.oneTimeBrl, "implantação"],
    [c.costs?.subscriptionBrlMonth, "assinatura"],
    [c.costs?.oversightMinutesPerMonth, "supervisão humana"],
  ].flatMap(([v, name]) => (v === undefined ? [name as string] : []));
  if (missing.length) out.push(`custo não informado, contado como zero: ${missing.join(", ")}`);
  return out;
}

export function roi(c: RoiCase): RoiResult {
  const warnings = roiWarnings(c);
  const k = c.costs ?? {};
  const scenarios = {} as ByScenario<RoiScenario>;
  for (const s of SCENARIOS) {
    const benefit = pick(c.annualBottleneckCostBrl, s) * pick(c.captureRate, s);
    const monthly =
      pick(k.subscriptionBrlMonth, s) +
      pick(k.itemsPerMonth, s) * pick(k.modelCostBrlPerItem, s) +
      (pick(k.oversightMinutesPerMonth, s) / 60) * pick(k.oversightHourlyBrl, s) +
      pick(k.otherRecurringBrlMonth, s);
    const recurring = 12 * monthly;
    const oneTime = pick(k.oneTimeBrl, s);
    const invested = recurring + oneTime;
    const net = benefit - recurring;
    scenarios[s] = {
      benefitBrl: round(benefit, 2),
      recurringCostBrl: round(recurring, 2),
      oneTimeBrl: round(oneTime, 2),
      netAnnualBrl: round(net, 2),
      roiYear1: invested > 0 ? round((benefit - invested) / invested, 3) : null,
      multiple: invested > 0 ? round(benefit / invested, 2) : null,
      paybackMonths: net > 0 ? round(oneTime / (net / 12), 1) : null,
    };
  }
  const operationalMultipliers: RoiResult["operationalMultipliers"] = {};
  for (const [name, ba] of Object.entries(c.beforeAfter ?? {})) {
    if (ba.before > 0 && ba.after > 0) {
      // > 1 always means "better": shorter times or higher throughput.
      const lowerIsBetter = ["time", "days", "hours", "minutes", "cost"].some(
        (w) => name.includes(w),
      );
      const factor = lowerIsBetter ? ba.before / ba.after : ba.after / ba.before;
      operationalMultipliers[name] = { ...ba, factor: round(factor, 2) };
    }
  }
  return {
    scenarios,
    operationalMultipliers,
    conservativeLoses: scenarios.conservative.netAnnualBrl <= 0,
    warnings,
  };
}
