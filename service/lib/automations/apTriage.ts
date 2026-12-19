/**
 * Accounts-payable invoice triage (plain code, no model).
 * Rules follow shared/skill_files/ap_invoice_triage.SKILL.md, in order:
 * no PO → amount mismatch > 2% → unknown vendor → duplicate → auto pay.
 * It never pays: `auto_pay` is a recommendation that goes through the
 * approval gate before any write to the ERP.
 */
import { z } from "zod";

export const AMOUNT_TOLERANCE = 0.02;
export const DUPLICATE_WINDOW_DAYS = 30;

export interface ApInvoice {
  invoice_id: string;
  vendor_id: string;
  vendor_in_master?: string;
  po_number?: string;
  po_amount_brl?: string | number;
  invoice_amount_brl: string | number;
  issue_date: string;
}

export interface ApTriageInput {
  invoice: ApInvoice;
  /** Earlier invoices from the same vendor (context assembled by code). */
  history?: ApInvoice[];
}

export type ApDecision = "auto_pay" | "human_review" | "reject";
export type ApRule =
  | "no_po"
  | "amount_mismatch"
  | "unknown_vendor"
  | "duplicate"
  | "all_checks_passed";

export interface ApTriageResult {
  invoice_id: string;
  decision: ApDecision;
  rule_fired: ApRule;
  reason: string;
}

const money = (v: string | number | undefined) => Number(v ?? 0) || 0;
const days = (a: string, b: string) =>
  Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

export function triageInvoice({ invoice, history = [] }: ApTriageInput): ApTriageResult {
  const id = invoice.invoice_id;
  const amount = money(invoice.invoice_amount_brl);
  if (!invoice.po_number?.trim()) {
    return { invoice_id: id, decision: "human_review", rule_fired: "no_po", reason: "Fatura sem pedido de compra." };
  }
  const po = money(invoice.po_amount_brl);
  const gap = po > 0 ? Math.abs(amount - po) / po : Infinity;
  if (gap > AMOUNT_TOLERANCE) {
    return {
      invoice_id: id,
      decision: "human_review",
      rule_fired: "amount_mismatch",
      reason: Number.isFinite(gap)
        ? `Valor difere ${(gap * 100).toFixed(2)}% do pedido (limite ${AMOUNT_TOLERANCE * 100}%).`
        : "Pedido sem valor para comparar.",
    };
  }
  if ((invoice.vendor_in_master ?? "").toLowerCase() !== "yes") {
    return { invoice_id: id, decision: "human_review", rule_fired: "unknown_vendor", reason: "Fornecedor fora do cadastro mestre." };
  }
  const dup = history.find(
    (h) =>
      h.invoice_id !== id &&
      h.vendor_id === invoice.vendor_id &&
      Date.parse(h.issue_date) <= Date.parse(invoice.issue_date) &&
      Math.abs(money(h.invoice_amount_brl) - amount) < 0.005 &&
      days(h.issue_date, invoice.issue_date) <= DUPLICATE_WINDOW_DAYS,
  );
  if (dup) {
    return {
      invoice_id: id,
      decision: "reject",
      rule_fired: "duplicate",
      reason: `Duplicada de ${dup.invoice_id} (mesmo fornecedor e valor em até ${DUPLICATE_WINDOW_DAYS} dias).`,
    };
  }
  return { invoice_id: id, decision: "auto_pay", rule_fired: "all_checks_passed", reason: "Todas as checagens passaram." };
}

/** Connector rows are external data: validate and coerce before use. */
const apInvoiceRow = z.object({
  invoice_id: z.coerce.string().min(1).max(100),
  vendor_id: z.coerce.string().min(1).max(100),
  vendor_in_master: z.coerce.string().max(10).optional(),
  po_number: z.coerce.string().max(100).optional(),
  po_amount_brl: z.union([z.string().max(40), z.number()]).optional(),
  invoice_amount_brl: z.union([z.string().max(40), z.number()]),
  issue_date: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
});

/** Valid rows only (invalid ones are skipped and counted). */
export function parseApInvoices(rows: Record<string, unknown>[]): {
  invoices: ApInvoice[];
  skipped: number;
} {
  const invoices: ApInvoice[] = [];
  for (const row of rows) {
    const r = apInvoiceRow.safeParse(row);
    if (r.success) invoices.push(r.data);
  }
  return { invoices, skipped: rows.length - invoices.length };
}

/**
 * Builds triage inputs for a batch: each invoice gets its vendor's earlier
 * invoices inside the duplicate window (all the rules need). Grouped by vendor
 * with a sliding window, so large ERPs stay linear-ish.
 */
export function withHistory(invoices: ApInvoice[]): ApTriageInput[] {
  const sorted = [...invoices].sort(
    (a, b) =>
      Date.parse(a.issue_date) - Date.parse(b.issue_date) ||
      String(a.invoice_id).localeCompare(String(b.invoice_id)),
  );
  const windowMs = DUPLICATE_WINDOW_DAYS * 86_400_000;
  const byVendor = new Map<string, ApInvoice[]>();
  return sorted.map((invoice) => {
    const seen = byVendor.get(invoice.vendor_id) ?? [];
    const now = Date.parse(invoice.issue_date);
    while (seen.length && now - Date.parse(seen[0].issue_date) > windowMs) seen.shift();
    const input = { invoice, history: [...seen] };
    seen.push(invoice);
    byVendor.set(invoice.vendor_id, seen);
    return input;
  });
}
