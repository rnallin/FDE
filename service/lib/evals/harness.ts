import type { Db } from "@/lib/db/client";
import { evalResults } from "@/lib/db/schema";
import type { Automation } from "@/lib/automations";

export interface EvalCase {
  input: unknown;
  expected: unknown;
}

export interface EvalFailure {
  caseIndex: number;
  field: string;
  expected: unknown;
  actual: unknown;
}

export interface EvalOutcome {
  passRate: number;
  passAtK: number;
  theoreticalPassAtK: number;
  failures: EvalFailure[];
  perCase: { passes: boolean[]; passedAll: boolean }[];
}

function diffFields(expected: unknown, actual: unknown): EvalFailure["field"][] {
  if (
    expected &&
    actual &&
    typeof expected === "object" &&
    typeof actual === "object"
  ) {
    const e = expected as Record<string, unknown>;
    const a = actual as Record<string, unknown>;
    return Object.keys(e).filter(
      (k) => JSON.stringify(e[k]) !== JSON.stringify(a[k]),
    );
  }
  return ["value"];
}

export function runEval(args: {
  automation: Automation;
  cases: EvalCase[];
  k: number;
}): EvalOutcome {
  const { automation, cases, k } = args;
  const perCase: EvalOutcome["perCase"] = [];
  const failures: EvalFailure[] = [];
  let totalPass = 0;
  let passAtKCount = 0;

  cases.forEach((c, caseIndex) => {
    const passes: boolean[] = [];
    for (let run = 0; run < k; run++) {
      const actual = automation.run(c.input);
      const ok = automation.evalMatch(c.expected, actual);
      passes.push(ok);
      if (!ok) {
        for (const field of diffFields(c.expected, actual)) {
          failures.push({
            caseIndex,
            field,
            expected: (c.expected as Record<string, unknown>)?.[field] ?? c.expected,
            actual: (actual as Record<string, unknown>)?.[field] ?? actual,
          });
        }
      }
    }
    if (passes.every(Boolean)) passAtKCount++;
    totalPass += passes.filter(Boolean).length;
    perCase.push({ passes, passedAll: passes.every(Boolean) });
  });

  const passRate = cases.length && k ? totalPass / (cases.length * k) : 0;
  const passAtK = cases.length ? passAtKCount / cases.length : 0;
  return {
    passRate,
    passAtK,
    theoreticalPassAtK: Math.pow(passRate, k),
    failures,
    perCase,
  };
}

export async function persistEvalResult(
  db: Db,
  args: {
    orgId: string;
    evalSetId: string;
    runId?: string;
    k: number;
    outcome: EvalOutcome;
  },
): Promise<string> {
  const [row] = await db
    .insert(evalResults)
    .values({
      orgId: args.orgId,
      evalSetId: args.evalSetId,
      runId: args.runId ?? null,
      k: args.k,
      passRate: String(args.outcome.passRate),
      passAtK: String(args.outcome.passAtK),
      failures: {
        theoreticalPassAtK: args.outcome.theoreticalPassAtK,
        items: args.outcome.failures,
      },
    })
    .returning({ id: evalResults.id });
  return row.id;
}
