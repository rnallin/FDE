import { describe, it, expect } from "vitest";
import { runEval } from "@/lib/evals/harness";
import type { Automation } from "@/lib/automations";

describe("eval harness", () => {
  it("computes passRate and pass@k on flaky automation", () => {
    let n = 0;
    const flaky: Automation = {
      name: "flaky",
      run: () => {
        n++;
        // deterministic 75% pass pattern: fail every 4th call
        return n % 4 === 0 ? "bad" : "good";
      },
      evalMatch: (e, a) => e === a,
    };
    const cases = Array.from({ length: 4 }, () => ({
      input: {},
      expected: "good",
    }));
    const out = runEval({ automation: flaky, cases, k: 3 });
    // 12 calls: calls 4,8,12 fail => 9/12 pass => passRate .75
    expect(out.passRate).toBeCloseTo(0.75);
    expect(out.theoreticalPassAtK).toBeCloseTo(Math.pow(0.75, 3));
    // case0: calls1-3 pass; case1: calls4-6 (4 fails); case2: 7,8,9 (8 fails); case3: 10,11,12 (12 fails)
    expect(out.passAtK).toBeCloseTo(0.25);
    expect(out.perCase.map((p) => p.passedAll)).toEqual([
      true,
      false,
      false,
      false,
    ]);
    expect(out.failures.length).toBe(3);
  });
});
