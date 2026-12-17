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
    automationKeys: [],
    status: "Sob medida (via diagnóstico)",
  },
  {
    department: "Receita & RevOps",
    capabilities: [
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
