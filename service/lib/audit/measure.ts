import { automations } from "@/lib/automations";
import type { ApTriageResult } from "@/lib/automations/apTriage";

/**
 * Pack-specific indicators, computed in code from the client's own data
 * (AGENTS.md rule 6). Each returns values keyed by indicator id, or {} when
 * the dataset is missing.
 */
export type PackMeasure = (rows: Record<string, unknown>[]) => {
  values: Record<string, number>;
  sampleSize: number;
};

const ratio = (num: number, den: number) => (den > 0 ? num / den : 0);

export const PACK_MEASURES: Record<string, { automationKey: string; measure: PackMeasure }> = {
  contabil: {
    automationKey: "ap_invoice_triage",
    measure: (rows): ReturnType<PackMeasure> => {
      const ap = automations.ap_invoice_triage;
      const inputs = ap.labels!.toCases(rows).map((c) => c.input);
      const results = inputs.map((i) => ap.run(i) as ApTriageResult);
      const n = results.length;
      const by = (rule: ApTriageResult["rule_fired"]) =>
        results.filter((r) => r.rule_fired === rule).length;
      const noPo = by("no_po");
      if (!n) return { sampleSize: 0, values: {} };
      return {
        sampleSize: n,
        values: {
              ap_touchless_rate: ratio(
                results.filter((r) => r.decision !== "human_review").length,
                n,
              ),
              ap_no_po_rate: ratio(noPo, n),
              ap_mismatch_rate: ratio(by("amount_mismatch"), n - noPo),
              ap_duplicate_rate: ratio(by("duplicate"), n),
        },
      };
    },
  },
};
