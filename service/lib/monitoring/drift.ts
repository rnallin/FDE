/**
 * Is a KPI worse than its baseline, or is it noise? Pure and code-only.
 *
 * Pack KPIs are proportions, so the test is a two-proportion z-test. A change
 * must be both statistically significant and large enough to matter. The
 * thresholds are Forward's assumptions, not industry figures. When the two
 * samples share records the test is conservative: it alerts later, not sooner.
 */
export const DRIFT_RULES = {
  /** 1.96 = 95% confidence, two-sided. */
  z: 1.96,
  /** Minimum change, in points of the ratio (0.05 = 5 p.p.). */
  minChange: 0.05,
  /** Fewer records than this on either side is not evidence. */
  minSample: 30,
};

export type DriftStatus = "ok" | "better" | "worse" | "insufficient_data" | "no_baseline";

export interface Sample {
  value: number;
  n: number;
}

export function driftOf(
  baseline: Sample | null,
  current: Sample,
  higherIsBetter: boolean,
): { status: DriftStatus; change: number | null } {
  if (!baseline) return { status: "no_baseline", change: null };
  const change = current.value - baseline.value;
  if (baseline.n < DRIFT_RULES.minSample || current.n < DRIFT_RULES.minSample) {
    return { status: "insufficient_data", change };
  }
  if (Math.abs(change) < DRIFT_RULES.minChange) return { status: "ok", change };
  const pooled =
    (baseline.value * baseline.n + current.value * current.n) / (baseline.n + current.n);
  const se = Math.sqrt(pooled * (1 - pooled) * (1 / baseline.n + 1 / current.n));
  // se is 0 only when both are 0% or both 100%, and then change is 0 too
  if (se === 0 || Math.abs(change) / se < DRIFT_RULES.z) return { status: "ok", change };
  return { status: change > 0 === higherIsBetter ? "better" : "worse", change };
}
