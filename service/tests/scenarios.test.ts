import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  costModel,
  roi,
  type BottleneckInput,
  type Ranged,
} from "@/lib/roi/scenarios";

const PLUGIN = path.resolve(__dirname, "../../plugin/skills");

// Same input as the Python scripts take (snake_case), so we can check parity.
const BOTTLENECKS: BottleneckInput[] = [
  {
    id: "ap_rework",
    name: "Retrabalho em faturas",
    type: "rework",
    params: {
      volume_per_month: 1200,
      loop_rate: { conservative: 0.15, base: 0.22, optimistic: 0.3 },
      minutes_per_loop: 12,
      monthly_salary_brl: 4200,
      charges_rate: { conservative: 0.7, base: 0.8, optimistic: 1.0 },
    },
    sources: { volume_per_month: "export ERP", loop_rate: "log de status" },
  },
  {
    id: "dso",
    name: "Capital de giro parado",
    type: "working_capital",
    params: {
      excess_days: { conservative: 4, base: 7, optimistic: 11 },
      annual_revenue_brl: 120_000_000,
      annual_cost_of_capital: 0.15,
    },
    sources: { excess_days: "CVM DFP, P75 do setor" },
  },
  {
    id: "dup",
    name: "Pagamentos duplicados",
    type: "errors",
    params: {
      events_per_month: { conservative: 1, base: 2, optimistic: 4 },
      cost_per_event_brl: 3500,
    },
  },
];

function python(script: string, input: unknown): Record<string, unknown> | null {
  const dir = mkdtempSync(path.join(tmpdir(), "forward-roi-"));
  const file = path.join(dir, "in.json");
  writeFileSync(file, JSON.stringify(input));
  try {
    const out = execFileSync("python3", ["-I", path.join(PLUGIN, script), file, "--json"], {
      encoding: "utf8",
    });
    return JSON.parse(out) as Record<string, unknown>;
  } catch {
    return null; // python3 not available: parity check skipped
  }
}

describe("cost model", () => {
  it("costs each bottleneck in three ordered scenarios and keeps sources", () => {
    const r = costModel(BOTTLENECKS);
    expect(r.bottlenecks[1].annualCostBrl).toEqual({
      conservative: 197260.27,
      base: 345205.48,
      optimistic: 542465.75,
    });
    expect(r.bottlenecks[2].annualCostBrl.base).toBe(84000);
    expect(r.bottlenecks[2].sources).toEqual({});
    expect(r.bottlenecks.every((b) => b.warning === null)).toBe(true);
  });

  it("flags scenarios out of order", () => {
    const r = costModel([
      { id: "x", type: "fixed", params: { annual_cost_brl: { conservative: 9, base: 5, optimistic: 7 } } },
    ]);
    expect(r.bottlenecks[0].warning).toMatch(/fora de ordem/);
  });

  it("matches the plugin's cost_model.py", () => {
    const py = python("bottleneck-costing/scripts/cost_model.py", { bottlenecks: BOTTLENECKS });
    if (!py) return;
    expect(costModel(BOTTLENECKS).totalAnnualCostBrl).toEqual(py.total_annual_cost_brl);
  });
});

describe("roi", () => {
  const total = costModel(BOTTLENECKS).totalAnnualCostBrl as Ranged;
  const costs = {
    one_time_brl: 25000,
    subscription_brl_month: 2500,
    items_per_month: 1200,
    model_cost_brl_per_item: 0.04,
    oversight_minutes_per_month: 600,
    oversight_hourly_brl: 85,
  };
  const capture = { conservative: 0.3, base: 0.5, optimistic: 0.65 };

  const result = roi({
    annualBottleneckCostBrl: total,
    captureRate: capture,
    costs: {
      oneTimeBrl: costs.one_time_brl,
      subscriptionBrlMonth: costs.subscription_brl_month,
      itemsPerMonth: costs.items_per_month,
      modelCostBrlPerItem: costs.model_cost_brl_per_item,
      oversightMinutesPerMonth: costs.oversight_minutes_per_month,
      oversightHourlyBrl: costs.oversight_hourly_brl,
    },
    beforeAfter: {
      cycle_time_days: { before: 24, after: 14 },
      items_per_fte_month: { before: 400, after: 950 },
    },
  });

  it("computes recurring cost, payback and multipliers", () => {
    // 12 × (2.500 + 1.200 × 0,04 + 600/60 × 85) = 40.776
    expect(result.scenarios.base.recurringCostBrl).toBe(40776);
    expect(result.operationalMultipliers.cycle_time_days.factor).toBe(1.71);
    expect(result.operationalMultipliers.items_per_fte_month.factor).toBe(2.38);
    expect(result.conservativeLoses).toBe(false);
  });

  it("matches the plugin's roi.py", () => {
    const py = python("roi-multiplier/scripts/roi.py", {
      annual_bottleneck_cost_brl: total,
      capture_rate: capture,
      costs,
    }) as { scenarios: Record<string, Record<string, number | null>> } | null;
    if (!py) return;
    for (const s of ["conservative", "base", "optimistic"] as const) {
      const ts = result.scenarios[s];
      expect(ts.benefitBrl).toBe(py.scenarios[s].benefit_brl);
      expect(ts.netAnnualBrl).toBe(py.scenarios[s].net_annual_brl);
      expect(ts.roiYear1).toBe(py.scenarios[s].roi_year1);
      expect(ts.multiple).toBe(py.scenarios[s].multiple);
      expect(ts.paybackMonths).toBe(py.scenarios[s].payback_months);
    }
  });

  it.each([
    ["too high", { conservative: 0.3, base: 0.5, optimistic: 0.95 }, costs, /acima de 0,8/],
    ["out of order", { conservative: 0.5, base: 0.3, optimistic: 0.6 }, costs, /fora de ordem/],
    ["no oversight cost", capture, { one_time_brl: 1, subscription_brl_month: 1 }, /supervisão humana/],
  ])("warns about a capture or cost unfit to publish (%s), like roi.py", (_, rate, c, message) => {
    const ts = roi({
      annualBottleneckCostBrl: total,
      captureRate: rate,
      costs: {
        oneTimeBrl: c.one_time_brl,
        subscriptionBrlMonth: c.subscription_brl_month,
        ...("oversight_minutes_per_month" in c
          ? { oversightMinutesPerMonth: c.oversight_minutes_per_month, oversightHourlyBrl: c.oversight_hourly_brl }
          : {}),
      },
    });
    expect(ts.warnings).toEqual([expect.stringMatching(message)]);
    const py = python("roi-multiplier/scripts/roi.py", { annual_bottleneck_cost_brl: total, capture_rate: rate, costs: c });
    if (py) expect(py.warnings).toEqual(ts.warnings);
  });

  it("refuses a capture rate that is not a share", () => {
    expect(result.warnings).toEqual([]);
    for (const captureRate of [-0.1, 35, NaN]) {
      expect(() => roi({ annualBottleneckCostBrl: 1, captureRate, costs: {} })).toThrow(/between 0 and 1/);
    }
  });

  it("warns when the conservative scenario does not pay", () => {
    const r = roi({ annualBottleneckCostBrl: 10000, captureRate: 0.3, costs: { subscriptionBrlMonth: 2500 } });
    expect(r.conservativeLoses).toBe(true);
    expect(r.scenarios.base.paybackMonths).toBeNull();
  });
});

describe("pyRound", () => {
  it("rounds exact ties to even like Python's round()", async () => {
    const { pyRound } = await import("@/lib/roi/round");
    expect(pyRound(0.0625, 3)).toBe(0.062);
    expect(pyRound(0.125, 2)).toBe(0.12);
    expect(pyRound(0.375, 2)).toBe(0.38);
    expect(pyRound(-0.0625, 3)).toBe(-0.062);
    expect(pyRound(1.0005, 3)).toBe(1); // 1.0005 is just below the tie in binary
    expect(pyRound(197260.274, 2)).toBe(197260.27);
  });
});
