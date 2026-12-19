import { describe, expect, it } from "vitest";
import { driftOf } from "@/lib/monitoring/drift";

describe("KPI drift", () => {
  const base = { value: 0.65, n: 400 };

  it("flags a significant change in the bad direction", () => {
    expect(driftOf(base, { value: 0.5, n: 400 }, true).status).toBe("worse");
    expect(driftOf(base, { value: 0.5, n: 400 }, false).status).toBe("better");
    expect(driftOf(base, { value: 0.8, n: 400 }, false).status).toBe("worse");
  });

  it("matches the two-proportion z-test by hand", () => {
    // pooled = 0.5, se = sqrt(0.25 * 2/100) = 0.0707; 0.14/0.0707 = 1.98 > 1.96
    expect(driftOf({ value: 0.43, n: 100 }, { value: 0.57, n: 100 }, false).status).toBe("worse");
    // 0.12/0.0707 = 1.70 < 1.96
    expect(driftOf({ value: 0.44, n: 100 }, { value: 0.56, n: 100 }, false).status).toBe("ok");
  });

  it("ignores small changes, small samples and missing baselines", () => {
    expect(driftOf({ value: 0.5, n: 1e6 }, { value: 0.46, n: 1e6 }, true).status).toBe("ok");
    expect(driftOf(base, { value: 0.1, n: 29 }, true).status).toBe("insufficient_data");
    expect(driftOf(null, { value: 0.1, n: 400 }, true).status).toBe("no_baseline");
    expect(driftOf({ value: 1, n: 50 }, { value: 1, n: 50 }, true).status).toBe("ok");
  });
});
