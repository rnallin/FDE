import { classify, type Ticket, type Classification } from "./ticketTriage";
import {
  triageInvoice,
  parseApInvoices,
  withHistory,
  type ApTriageInput,
  type ApTriageResult,
} from "./apTriage";
import { detectInjection } from "@/lib/governance/injection";

export interface EvalCaseSpec {
  input: unknown;
  expected: unknown;
}

export interface Automation {
  name: string;
  run(input: unknown): unknown;
  evalMatch(expected: unknown, actual: unknown): boolean;
  // true when the org's datasets carry ground-truth labels for this automation
  hasLabels?: boolean;
  // false when the output still needs a person (counts toward KPIs in observe)
  handledWithoutHuman?(output: unknown): boolean;
  // how to find the labeled dataset and turn its rows into eval cases
  labels?: {
    matches(columns: string[]): boolean;
    toCases(rows: Record<string, unknown>[]): EvalCaseSpec[];
  };
}

interface OrderInput {
  order_id: string;
  product_category?: string;
  value_usd?: string | number;
  order_date?: string;
  delivery_date?: string;
  disruption_flag?: string;
  notes?: string;
}

export function expediteOrder(order: OrderInput): {
  order_id: string;
  expedite: boolean;
  priority: "expedite" | "standard";
  reasons: string[];
} {
  const reasons: string[] = [];
  const leadDays =
    order.order_date && order.delivery_date
      ? Math.round(
          (Date.parse(order.delivery_date) - Date.parse(order.order_date)) /
            86_400_000,
        )
      : null;
  if (order.disruption_flag?.toLowerCase() === "yes") {
    reasons.push("disruption_flag");
  }
  if ((order.product_category ?? "").toLowerCase().includes("perishable")) {
    reasons.push("perishable");
  }
  if (leadDays !== null && leadDays <= 3) reasons.push("short_lead_time");
  const value = Number(order.value_usd) || 0;
  if (value >= 30_000) reasons.push("high_value");
  const expedite = reasons.length >= 1 && (reasons.includes("disruption_flag") || reasons.length >= 2);
  return {
    order_id: order.order_id,
    expedite,
    priority: expedite ? "expedite" : "standard",
    reasons,
  };
}

export const automations: Record<string, Automation> = {
  ap_invoice_triage: {
    name: "Triagem de faturas (contas a pagar)",
    hasLabels: true,
    labels: {
      matches: (cols) =>
        cols.includes("invoice_id") && cols.includes("expected_decision"),
      toCases: (rows) => {
        const byId = new Map(rows.map((r) => [String(r.invoice_id), r]));
        const { invoices } = parseApInvoices(rows);
        return withHistory(invoices).map((input) => {
          const r = byId.get(String(input.invoice.invoice_id))!;
          return {
            input,
            expected: { decision: r.expected_decision, rule_fired: r.expected_rule },
          };
        });
      },
    },
    run: (input) => triageInvoice(input as ApTriageInput),
    handledWithoutHuman: (out) =>
      (out as ApTriageResult).decision !== "human_review",
    evalMatch: (expected, actual) => {
      const e = expected as { decision: string; rule_fired: string };
      const a = actual as ApTriageResult;
      return e.decision === a.decision && e.rule_fired === a.rule_fired;
    },
  },
  ticket_triage: {
    name: "Ticket triage",
    hasLabels: true,
    labels: {
      matches: (cols) => cols.includes("category") && cols.includes("priority"),
      toCases: (rows) =>
        rows.map((r) => ({
          input: {
            ticket_id: r.ticket_id,
            channel: r.channel,
            subject: r.subject,
            body: r.body,
          },
          expected: { category: r.category, priority: r.priority },
        })),
    },
    run: (input) => {
      const t = input as Ticket;
      const inj = detectInjection(`${t.subject ?? ""}\n${t.body ?? ""}`);
      if (inj.flagged) {
        return {
          ticket_id: t.ticket_id,
          category: "security_flag",
          priority: "high",
          route: "manual_review",
          requires_approval: true,
          confidence: 0,
          rolled_back: false,
          injection_signals: inj.signals,
        } satisfies Classification & { injection_signals: string[] };
      }
      return classify(t);
    },
    handledWithoutHuman: (out) =>
      (out as Classification).route !== "manual_review",
    evalMatch: (expected, actual) => {
      const e = expected as { category: string; priority: string };
      const a = actual as Classification;
      return e.category === a.category && e.priority === a.priority;
    },
  },
  // NOTE: orders.csv carries no ground-truth expedite labels, so order_expedite
  // is excluded from eval set generation; evalMatch exists only for future data.
  order_expedite: {
    name: "Order expedite",
    hasLabels: false,
    run: (input) => expediteOrder(input as OrderInput),
    evalMatch: (expected, actual) =>
      JSON.stringify(expected) === JSON.stringify(actual),
  },
};
