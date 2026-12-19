export interface AgentPack {
  department: string;
  capabilities: string[];
  systems: string[];
  automationKeys: string[];
  status: "Disponível" | "Sob medida (via diagnóstico)";
}

export const AGENT_PACKS: AgentPack[] = [
  {
    department: "Finanças",
    capabilities: [
      "Triagem de exceções de contas a pagar",
      "Conciliação entre sistemas",
      "Prontidão de fechamento",
      "Previsão de caixa",
    ],
    systems: ["ERP", "NetSuite", "SAP", "TOTVS", "Omie"],
    automationKeys: ["ap_invoice_triage"],
    status: "Disponível",
  },
  {
    department: "Receita & RevOps",
    capabilities: [
      "Auditoria de calls de vendas (SPIN e MEDDPICC)",
      "Roteamento de aprovações do deal desk",
      "Higiene de CRM",
      "Apoio ao forecast",
      "Questionários de segurança",
    ],
    systems: ["Salesforce", "HubSpot", "Slack"],
    automationKeys: [],
    status: "Sob medida (via diagnóstico)",
  },
  {
    department: "Operações & Logística",
    capabilities: [
      "Detecção e roteamento de exceções",
      "Priorização de pedidos urgentes",
      "Scorecard de fornecedores",
    ],
    systems: ["ERP", "WMS", "planilhas"],
    automationKeys: ["order_expedite"],
    status: "Disponível",
  },
  {
    department: "Suporte",
    capabilities: [
      "Triagem de tickets",
      "Roteamento por prioridade",
      "Respostas sugeridas",
    ],
    systems: ["Zendesk", "Slack", "Microsoft Teams"],
    automationKeys: ["ticket_triage"],
    status: "Disponível",
  },
  {
    department: "Compliance & Risco",
    capabilities: [
      "Prazos regulatórios",
      "Documentação de auditoria",
      "Exceções de política",
    ],
    systems: ["ERP", "DMS", "planilhas"],
    automationKeys: [],
    status: "Sob medida (via diagnóstico)",
  },
  {
    department: "Compras",
    capabilities: [
      "Onboarding de fornecedor",
      "Aprovações de compra",
      "Gasto fora de contrato",
    ],
    systems: ["ERP", "Coupa", "planilhas"],
    automationKeys: [],
    status: "Sob medida (via diagnóstico)",
  },
];

// ---------------------------------------------------------------------------
// Audit packs (Forward 2.0). Each pack lists the indicators the diagnose node
// computes in code, the processes it audits and the automations it can run.
// To add one, follow .claude/skills/add-audit-pack/SKILL.md.
// ---------------------------------------------------------------------------

export type IndicatorUnit = "%" | "h/mês" | "R$/ano" | "n";

export interface PackIndicator {
  id: string;
  name: string;
  unit: IndicatorUnit;
  /** How it is computed, in plain words (goes into the report). */
  formula: string;
  /** Fields of the snapshot or dataset the number comes from. */
  sourceFields: string[];
  higherIsBetter: boolean;
}

export interface AuditPack {
  key: string;
  department: string;
  /** Vertical used to look up public benchmarks (research/ JSON). */
  vertical: string;
  /** Process keys (from connector snapshots) this pack audits. */
  processKeys: string[];
  automationKeys: string[];
  indicators: PackIndicator[];
}

/** Indicators every process gets, from the Operating Graph. */
export const PROCESS_INDICATORS: PackIndicator[] = [
  {
    id: "process_hours_month",
    name: "Horas de trabalho por mês",
    unit: "h/mês",
    formula: "Σ minutos por etapa × volume mensal ÷ 60",
    sourceFields: ["steps.minutes", "volumePerMonth"],
    higherIsBetter: false,
  },
  {
    id: "automatable_share",
    name: "Parcela automatizável do tempo",
    unit: "%",
    formula: "minutos em etapas código/agente ÷ minutos totais",
    sourceFields: ["steps.minutes", "steps.bucket"],
    higherIsBetter: false,
  },
  {
    id: "rework_loops",
    name: "Loops de retrabalho",
    unit: "n",
    formula: "nº de etapas que voltam a uma etapa anterior",
    sourceFields: ["steps.loopsBackTo"],
    higherIsBetter: false,
  },
  {
    id: "delete_hours_month",
    name: "Horas em etapas que não deveriam existir",
    unit: "h/mês",
    formula: "Σ minutos em etapas do bucket eliminar × volume ÷ 60",
    sourceFields: ["steps.minutes", "steps.bucket", "volumePerMonth"],
    higherIsBetter: false,
  },
];

export const AUDIT_PACKS: AuditPack[] = [
  {
    key: "contabil",
    department: "Finanças",
    vertical: "contabilidade-bpo",
    processKeys: ["ap_invoice_triage"],
    automationKeys: ["ap_invoice_triage"],
    indicators: [
      {
        id: "ap_touchless_rate",
        name: "Faturas sem toque humano",
        unit: "%",
        formula: "faturas decididas sem revisão humana ÷ faturas do período",
        sourceFields: ["ap_invoices.*"],
        higherIsBetter: true,
      },
      {
        id: "ap_no_po_rate",
        name: "Faturas sem pedido de compra",
        unit: "%",
        formula: "faturas sem nº de pedido ÷ faturas do período",
        sourceFields: ["ap_invoices.po_number"],
        higherIsBetter: false,
      },
      {
        id: "ap_mismatch_rate",
        name: "Divergência de valor acima de 2%",
        unit: "%",
        formula: "faturas com |valor − pedido| ÷ pedido > 2% ÷ faturas com pedido",
        sourceFields: ["ap_invoices.invoice_amount_brl", "ap_invoices.po_amount_brl"],
        higherIsBetter: false,
      },
      {
        id: "ap_duplicate_rate",
        name: "Faturas duplicadas barradas",
        unit: "%",
        formula: "mesmo fornecedor e valor em até 30 dias ÷ faturas do período",
        sourceFields: ["ap_invoices.vendor_id", "ap_invoices.invoice_amount_brl", "ap_invoices.issue_date"],
        higherIsBetter: false,
      },
    ],
  },
  {
    key: "vendas",
    department: "Receita & RevOps",
    vertical: "vendas",
    processKeys: [],
    automationKeys: [],
    indicators: [
      {
        id: "rep_talk_share",
        name: "Fala do vendedor",
        unit: "%",
        formula: "duração (VTT) ou palavras (TXT) do vendedor ÷ total da reunião",
        sourceFields: ["transcripts.content"],
        higherIsBetter: false,
      },
      {
        id: "meddpicc_coverage",
        name: "Cobertura MEDDPICC",
        unit: "%",
        formula: "Σ notas 0–2 nos 8 critérios ÷ 16",
        sourceFields: ["transcripts.scores"],
        higherIsBetter: true,
      },
    ],
  },
];

export function packForProcess(processKey: string): AuditPack | undefined {
  return AUDIT_PACKS.find((p) => p.processKeys.includes(processKey));
}
