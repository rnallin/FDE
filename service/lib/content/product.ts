import type { Bucket } from "@/components/site/ui";

/** Product facts used by more than one page. Keep in step with AGENTS.md. */
export const CYCLE = [
  ["Descobrir", "Encontra sistemas, dados e papéis.", "Mapa da operação"],
  ["Diagnosticar", "Mede os indicadores e acha os gargalos.", "State of Work"],
  ["Priorizar", "Ordena o que fazer por valor e esforço.", "Oportunidades em R$"],
  ["Desenhar", "Propõe a solução e espera você aprovar o plano.", "Plano aprovado"],
  ["Avaliar", "Testa em casos reais. Sem a nota mínima, não avança.", "Resultado do teste"],
  ["Implantar", "Espera você aprovar e entra em produção.", "Automação ativa"],
  ["Monitorar", "Refaz as contas todo dia e avisa se algo piorar.", "Alertas e indicadores"],
  ["Melhorar", "Leva o que aprendeu para a próxima rodada.", "Aprendizados"],
] as const;

/** Synthetic accounts-payable process, the same the demo connector serves. */
export const AP_STEPS: Array<{ name: string; short: string; minutes: number; bucket: Bucket; loop?: boolean }> = [
  { name: "Receber fatura", short: "Receber", minutes: 0, bucket: "plain_code" },
  { name: "Conferir pedido de compra", short: "Conferir pedido", minutes: 6, bucket: "plain_code" },
  { name: "Comparar valor com o pedido", short: "Comparar valor", minutes: 4, bucket: "plain_code" },
  { name: "Checar duplicidade", short: "Duplicidade", minutes: 3, bucket: "plain_code" },
  { name: "Validar fornecedor no cadastro", short: "Fornecedor", minutes: 2, bucket: "plain_code" },
  { name: "Imprimir e colher visto do gerente", short: "Visto em papel", minutes: 5, bucket: "delete" },
  { name: "Resolver divergência com fornecedor", short: "Divergência", minutes: 15, bucket: "human", loop: true },
  { name: "Aprovar pagamento", short: "Aprovar", minutes: 3, bucket: "human" },
];

export const INSTALL = `claude plugin marketplace add rnallin/FDE
claude plugin install forward@forward`;
