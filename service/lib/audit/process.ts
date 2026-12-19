import type { ProcessSnapshot } from "@/lib/connectors/types";

type Step = ProcessSnapshot["steps"][number];

/**
 * Range on the per-step minutes from the snapshot. It is an assumption, not a
 * measurement: snapshot times are typical values without a spread.
 */
export const MINUTES_RANGE = { conservative: 0.8, base: 1, optimistic: 1.2 };

/** The same range applied to any figure that is proportional to those minutes. */
export function minutesRange(value: number): { low: number; high: number } {
  return { low: value * MINUTES_RANGE.conservative, high: value * MINUTES_RANGE.optimistic };
}

/**
 * What part of a process can be costed per item. Steps that loop back
 * (`loopsBackTo`) are rework or exceptions: they do not happen on every item,
 * and without a measured return rate they stay out of the R$ figures. They are
 * listed so the report can say what is still unquantified.
 * Shared by `diagnose` and `prioritize` so both give the same numbers.
 */
export interface ProcessCostBasis {
  /** Minutes per item in code/agent steps on the main path. */
  automatableMinutes: number;
  /** "agent" when at least one of those steps needs judgement. */
  automatableBucket: "agent" | "plain_code";
  /** Steps that should not exist (bucket delete), main path only. */
  deleteSteps: Step[];
  /** automatable + delete minutes per item. */
  addressableMinutes: number;
  /** Rework/exception steps not costed until a return rate is measured. */
  loopSteps: Array<Pick<Step, "id" | "name" | "minutes" | "bucket" | "loopsBackTo">>;
}

export function processCostBasis(proc: ProcessSnapshot): ProcessCostBasis {
  const mainPath = proc.steps.filter((s) => !s.loopsBackTo);
  const automatableMinutes = mainPath
    .filter((s) => s.bucket === "agent" || s.bucket === "plain_code")
    .reduce((sum, s) => sum + s.minutes, 0);
  const deleteSteps = mainPath.filter((s) => s.bucket === "delete");
  const deleteMinutes = deleteSteps.reduce((sum, s) => sum + s.minutes, 0);
  return {
    automatableMinutes,
    automatableBucket: mainPath.some((s) => s.bucket === "agent") ? "agent" : "plain_code",
    deleteSteps,
    addressableMinutes: automatableMinutes + deleteMinutes,
    loopSteps: proc.steps
      .filter((s) => s.loopsBackTo)
      .map(({ id, name, minutes, bucket, loopsBackTo }) => ({ id, name, minutes, bucket, loopsBackTo })),
  };
}
