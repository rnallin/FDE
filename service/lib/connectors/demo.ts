import { z } from "zod";
import { readCsvRows } from "./csv";
import type {
  Connector,
  ConnectorSnapshot,
  ProcessSnapshot,
  ToolDef,
} from "./types";

const SEED_DIR = "db/seed-data";

function keyOf(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
}

type Bucket = "delete" | "plain_code" | "agent" | "human";

function quoteToCash(rows: Record<string, string>[]): ProcessSnapshot {
  return {
    key: "quote_to_cash",
    name: "Quote to Cash",
    volumePerMonth: 400,
    steps: rows.map((r) => ({
      id: r.step_id,
      name: r.step_name,
      system: r.system,
      owner: r.owner,
      minutes: Number(r.typical_time_minutes) || 0,
      loopsBackTo: r.loops_back_to || undefined,
      bucket: (r.bucket || undefined) as Bucket | undefined,
    })),
  };
}

const SUPPORT_TRIAGE: ProcessSnapshot = {
  key: "support_triage",
  name: "Support Triage",
  volumePerMonth: 1200,
  steps: [
    { id: "1", name: "Receive ticket", system: "Helpdesk", owner: "System", minutes: 0, bucket: "plain_code" },
    { id: "2", name: "Read & categorize", system: "Helpdesk", owner: "Support agent", minutes: 6, bucket: "agent" },
    { id: "3", name: "Set priority", system: "Helpdesk", owner: "Support agent", minutes: 3, bucket: "agent" },
    { id: "4", name: "Route to queue", system: "Helpdesk", owner: "Support agent", minutes: 2, bucket: "plain_code" },
    { id: "5", name: "Respond to customer", system: "Helpdesk", owner: "Support agent", minutes: 9, bucket: "human" },
  ],
};

const ORDER_EXPEDITE: ProcessSnapshot = {
  key: "order_expedite",
  name: "Order Expedite",
  volumePerMonth: 2000,
  steps: [
    { id: "1", name: "Intake order", system: "ERP", owner: "System", minutes: 0, bucket: "plain_code" },
    { id: "2", name: "Check disruption signals", system: "TMS", owner: "Ops analyst", minutes: 8, bucket: "agent" },
    { id: "3", name: "Assess perishability & lead time", system: "TMS", owner: "Ops analyst", minutes: 7, bucket: "agent" },
    { id: "4", name: "Prioritize & flag expedite", system: "ERP", owner: "Ops analyst", minutes: 3, bucket: "plain_code" },
    { id: "5", name: "Confirm with customer", system: "Email", owner: "Account manager", minutes: 12, bucket: "human" },
  ],
};

// Accounts payable (first vertical: accounting & BPO). Labeled data in
// db/seed-data/ap_invoices.csv (copy of shared/cases/ap_invoices.csv).
const AP_INVOICE_TRIAGE: ProcessSnapshot = {
  key: "ap_invoice_triage",
  name: "Contas a Pagar — triagem de faturas",
  volumePerMonth: 1500,
  steps: [
    { id: "1", name: "Receber fatura", system: "Email", owner: "System", minutes: 0, bucket: "plain_code" },
    { id: "2", name: "Conferir pedido de compra", system: "ERP", owner: "Analista de contas a pagar", minutes: 6, bucket: "plain_code" },
    { id: "3", name: "Comparar valor com o pedido", system: "ERP", owner: "Analista de contas a pagar", minutes: 4, bucket: "plain_code" },
    { id: "4", name: "Checar duplicidade", system: "ERP", owner: "Analista de contas a pagar", minutes: 3, bucket: "plain_code" },
    { id: "5", name: "Validar fornecedor no cadastro", system: "ERP", owner: "Analista de contas a pagar", minutes: 2, bucket: "plain_code" },
    { id: "6", name: "Imprimir e colher visto do gerente", system: "Papel", owner: "Gerente financeiro", minutes: 5, bucket: "delete" },
    { id: "7", name: "Resolver divergência com fornecedor", system: "Email", owner: "Analista de contas a pagar", minutes: 15, loopsBackTo: "3", bucket: "human" },
    { id: "8", name: "Aprovar pagamento", system: "ERP", owner: "Gerente financeiro", minutes: 3, bucket: "human" },
  ],
};

export function demoSnapshot(
  seedDir: string = SEED_DIR,
): ConnectorSnapshot {
  const quote = readCsvRows(`${seedDir}/quote_process.csv`);
  const tickets = readCsvRows(`${seedDir}/tickets.csv`);
  const orders = readCsvRows(`${seedDir}/orders.csv`);
  const invoices = readCsvRows(`${seedDir}/ap_invoices.csv`);

  const systems = new Map<string, { key: string; name: string; kind: string }>();
  for (const r of quote) {
    if (!systems.has(r.system)) {
      systems.set(r.system, { key: keyOf(r.system), name: r.system, kind: "saas" });
    }
  }
  for (const name of ["Helpdesk", "TMS", "ERP", "Email", "Papel"]) {
    if (!systems.has(name)) {
      systems.set(name, { key: keyOf(name), name, kind: "saas" });
    }
  }

  const roles = new Map<string, { key: string; name: string }>();
  const processes = [quoteToCash(quote), SUPPORT_TRIAGE, ORDER_EXPEDITE, AP_INVOICE_TRIAGE];
  for (const p of processes) {
    for (const s of p.steps) {
      if (!roles.has(s.owner)) roles.set(s.owner, { key: keyOf(s.owner), name: s.owner });
    }
  }

  return {
    systems: [...systems.values()],
    processes,
    datasets: [
      {
        key: "ap_invoices",
        name: "Faturas de contas a pagar (rotuladas)",
        system: "ERP",
        columns: Object.keys(invoices[0] ?? {}),
        rowCount: invoices.length,
        sample: invoices.slice(0, 5),
      },
      {
        key: "tickets",
        name: "Support tickets (labeled)",
        system: "Helpdesk",
        columns: ["ticket_id", "channel", "subject", "body", "category", "priority"],
        rowCount: tickets.length,
        sample: tickets.slice(0, 5),
      },
      {
        key: "orders",
        name: "Orders",
        system: "ERP",
        columns: Object.keys(orders[0] ?? {}),
        rowCount: orders.length,
        sample: orders.slice(0, 5),
      },
      {
        key: "quote_process",
        name: "Quote process steps",
        system: "Salesforce",
        columns: Object.keys(quote[0] ?? {}),
        rowCount: quote.length,
        sample: quote.slice(0, 5),
      },
    ],
    roles: [...roles.values()],
  };
}

export function createDemoConnector(
  id: string = "demo",
  mode: "read" | "write" = "read",
  seedDir: string = SEED_DIR,
): Connector {
  const outbox: Array<{ tool: string; args: unknown }> = [];
  const tools: ToolDef[] = [
    {
      name: "list_tickets",
      description: "List support tickets",
      kind: "read",
      inputSchema: z.object({}),
    },
    {
      name: "get_ticket",
      description: "Get a single ticket by id",
      kind: "read",
      inputSchema: z.object({ ticket_id: z.string() }),
    },
    {
      name: "list_ap_invoices",
      description: "List accounts-payable invoices",
      kind: "read",
      inputSchema: z.object({}),
    },
    {
      name: "list_orders",
      description: "List orders",
      kind: "read",
      inputSchema: z.object({}),
    },
    {
      name: "route_ticket",
      description: "Route a ticket to a queue (recorded to outbox)",
      kind: "write",
      inputSchema: z.object({ ticket_id: z.string(), queue: z.string() }),
    },
    {
      name: "update_order_priority",
      description: "Update an order's priority (recorded to outbox)",
      kind: "write",
      inputSchema: z.object({ order_id: z.string(), priority: z.string() }),
    },
  ];
  return {
    id,
    type: "demo",
    mode,
    snapshot: () => Promise.resolve(demoSnapshot(seedDir)),
    listTools: () => Promise.resolve(tools),
    callTool: (name, args) => {
      if (name === "list_tickets") {
        return Promise.resolve(readCsvRows(`${seedDir}/tickets.csv`));
      }
      if (name === "get_ticket") {
        const { ticket_id } = args as { ticket_id: string };
        const t = readCsvRows(`${seedDir}/tickets.csv`).find(
          (r) => r.ticket_id === ticket_id,
        );
        if (!t) throw new Error(`ticket ${ticket_id} not found`);
        return Promise.resolve(t);
      }
      if (name === "list_ap_invoices") {
        return Promise.resolve(readCsvRows(`${seedDir}/ap_invoices.csv`));
      }
      if (name === "list_orders") {
        return Promise.resolve(readCsvRows(`${seedDir}/orders.csv`));
      }
      if (name === "route_ticket" || name === "update_order_priority") {
        outbox.push({ tool: name, args });
        return Promise.resolve({ ok: true, outboxSize: outbox.length });
      }
      throw new Error(`unknown tool ${name}`);
    },
  };
}
