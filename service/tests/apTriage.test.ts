import { describe, expect, it } from "vitest";
import { readCsvRows } from "@/lib/connectors/csv";
import { automations } from "@/lib/automations";
import { runEval } from "@/lib/evals/harness";
import { triageInvoice } from "@/lib/automations/apTriage";

const rows = readCsvRows("db/seed-data/ap_invoices.csv");
const ap = automations.ap_invoice_triage;

describe("AP invoice triage", () => {
  it("passes the labeled eval set (gate 0.9)", () => {
    const cases = ap.labels!.toCases(rows);
    expect(cases.length).toBe(rows.length);
    const outcome = runEval({ automation: ap, cases, k: 3 });
    expect(outcome.passRate).toBe(1);
  });

  it("applies the rules in the skill file's order", () => {
    const base = {
      invoice_id: "NF-1",
      vendor_id: "FOR-1",
      vendor_in_master: "yes",
      po_number: "PO-1",
      po_amount_brl: "1000.00",
      invoice_amount_brl: "1000.00",
      issue_date: "2026-03-10",
    };
    expect(triageInvoice({ invoice: { ...base, po_number: "" } }).rule_fired).toBe("no_po");
    // exactly 2% is within tolerance; above it goes to a person
    expect(triageInvoice({ invoice: { ...base, invoice_amount_brl: "1020.00" } }).decision).toBe("auto_pay");
    expect(triageInvoice({ invoice: { ...base, invoice_amount_brl: "1020.10" } }).rule_fired).toBe("amount_mismatch");
    // mismatch wins over unknown vendor (order matters)
    expect(
      triageInvoice({ invoice: { ...base, vendor_in_master: "no", invoice_amount_brl: "1500" } }).rule_fired,
    ).toBe("amount_mismatch");
    expect(triageInvoice({ invoice: { ...base, vendor_in_master: "no" } }).rule_fired).toBe("unknown_vendor");
    const earlier = { ...base, invoice_id: "NF-0", issue_date: "2026-02-20" };
    expect(triageInvoice({ invoice: base, history: [earlier] }).decision).toBe("reject");
    const old = { ...earlier, issue_date: "2026-01-20" };
    expect(triageInvoice({ invoice: base, history: [old] }).decision).toBe("auto_pay");
  });
});

describe("audit pack registry", () => {
  it("keeps packs, processes and automations consistent", async () => {
    const { AUDIT_PACKS, AGENT_PACKS, PROCESS_INDICATORS } = await import("@/lib/packs");
    const { automations } = await import("@/lib/automations");
    const { PACK_MEASURES } = await import("@/lib/audit/measure");
    const ids = new Set<string>();
    for (const ind of [...PROCESS_INDICATORS, ...AUDIT_PACKS.flatMap((p) => p.indicators)]) {
      expect(ids.has(ind.id), `duplicate indicator ${ind.id}`).toBe(false);
      ids.add(ind.id);
      expect(ind.formula.length).toBeGreaterThan(0);
      expect(ind.sourceFields.length).toBeGreaterThan(0);
    }
    for (const pack of AUDIT_PACKS) {
      for (const key of pack.automationKeys) expect(automations[key], key).toBeDefined();
      const m = PACK_MEASURES[pack.key];
      if (m) expect(automations[m.automationKey]?.labels).toBeDefined();
    }
    for (const key of AGENT_PACKS.flatMap((p) => p.automationKeys)) {
      expect(automations[key], key).toBeDefined();
    }
  });
});
