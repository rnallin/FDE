import fs from "node:fs";
import path from "node:path";
import { layout, type Bucket, type Operation, type RawProcess } from "@/lib/site/operation";
import { AP_STEPS } from "./product";

/** The demo connector keeps English names; the site shows Portuguese. */
const PT: Record<string, string> = {
  "Quote to Cash": "Da cotação ao recebimento",
  "Support Triage": "Suporte",
  "Order Expedite": "Pedidos urgentes",
  "Contas a Pagar — triagem de faturas": "Contas a pagar",
  "Build quote": "Montar cotação",
  "Submit quote": "Enviar cotação para análise",
  "Route to deal desk": "Encaminhar à mesa de negociação",
  "Pricing exception check": "Checar exceção de preço",
  "Discount approval": "Aprovar desconto",
  "Legal clause check": "Checar cláusulas",
  "Legal redline": "Revisar contrato no jurídico",
  "Send quote to customer": "Enviar cotação ao cliente",
  "Track customer response": "Acompanhar resposta",
  "Negotiate terms": "Negociar condições",
  "Revise quote": "Revisar cotação",
  "Re-approve discount": "Reaprovar desconto",
  "Generate contract": "Gerar contrato",
  Sign: "Assinar",
  "Book order": "Registrar pedido",
  "Assign delivery resources": "Alocar equipe de entrega",
  "Generate invoice": "Emitir fatura",
  "Reconcile payment": "Conciliar pagamento",
  "Update forecast": "Atualizar previsão",
  "Post-mortem status meeting": "Reunião de status pós-venda",
  "Receive ticket": "Receber chamado",
  "Read & categorize": "Ler e classificar",
  "Set priority": "Definir prioridade",
  "Route to queue": "Encaminhar para a fila",
  "Respond to customer": "Responder ao cliente",
  "Intake order": "Receber pedido",
  "Check disruption signals": "Checar sinais de atraso",
  "Assess perishability & lead time": "Avaliar prazo e validade",
  "Prioritize & flag expedite": "Priorizar o urgente",
  "Confirm with customer": "Confirmar com o cliente",
  "Pricing tool": "Precificação",
  "Contract system": "Contratos",
  Provisioning: "Recursos",
  Email: "E-mail",
  "Sales rep": "Vendas",
  "Deal desk": "Mesa de negociação",
  "Sales manager": "Gerente de vendas",
  Legal: "Jurídico",
  Customer: "Cliente",
  Ops: "Operações",
  Finance: "Financeiro",
  System: "Sistema",
  "Support agent": "Atendente",
  "Ops analyst": "Analista de operações",
  "Account manager": "Gerente de conta",
};
export const pt = (s: string) => PT[s] ?? s;
/** For sentences that quote a process or a step by name. */
export const ptText = (s: string) =>
  ["Quote to Cash", "Order Expedite", "Contas a Pagar — triagem de faturas", "Post-mortem status meeting"]
    .reduce((t, k) => t.replaceAll(k, PT[k]), s)
    .replaceAll("Support Triage", "Triagem de suporte");

interface Snapshot {
  graph: {
    nodes: Array<{ id: string; kind: string; key: string; label: string; props: Record<string, unknown> | null }>;
    edges: Array<{ fromId: string; toId: string; kind: string }>;
  };
  stateOfWork: { processes: Array<{ key: string; volumePerMonth: number }> };
}

/** Exceptions: one invoice in four in this illustration, not a measured rate. */
const EXCEPTION_SHARE = 0.25;
const ORDER = ["ap_invoice_triage", "support_triage", "order_expedite", "quote_to_cash"];
const stepIndex = (key: string) => Number(key.split(":")[1]) - 1;

/** The Operating Graph of the demo audit, ready to draw. */
export function loadOperation(): Operation {
  const file = path.join(process.cwd(), "public/demo-audit.json");
  const { graph, stateOfWork } = JSON.parse(fs.readFileSync(file, "utf8")) as Snapshot;
  const keyOf = new Map(graph.nodes.map((n) => [n.id, n.key]));
  const loops = graph.edges
    .filter((e) => e.kind === "loops_back_to")
    .map((e) => [keyOf.get(e.fromId)!, keyOf.get(e.toId)!] as const);
  const exceptions = new Set(AP_STEPS.filter((s) => s.loop).map((s) => s.name));

  const processes = ORDER.map((key): RawProcess => {
    const node = graph.nodes.find((n) => n.kind === "process" && n.key === key)!;
    return {
      key,
      name: pt(node.label),
      volume: stateOfWork.processes.find((p) => p.key === key)!.volumePerMonth,
      steps: graph.nodes
        .filter((n) => n.kind === "step" && n.key.startsWith(`${key}:`))
        .sort((a, b) => stepIndex(a.key) - stepIndex(b.key))
        .map((n) => ({
          name: pt(n.label),
          system: pt(String(n.props?.system)),
          owner: pt(String(n.props?.owner)),
          minutes: Number(n.props?.minutes),
          bucket: n.props?.bucket as Bucket,
          loopTo: loops.filter(([from]) => from === n.key).map(([, to]) => stepIndex(to)),
          visits: exceptions.has(n.label) ? EXCEPTION_SHARE : 1,
        })),
    };
  });
  return layout(processes);
}
