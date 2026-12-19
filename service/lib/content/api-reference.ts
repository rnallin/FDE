/** Public API reference. `tests/site-content.test.ts` checks it against the code. */
export const SCOPES = [
  ["read", "Ler relatórios, grafo, oportunidades, monitoramento e referências de mercado, e fazer perguntas."],
  ["run:audit", "Iniciar auditorias. Elas consomem orçamento de IA e param na aprovação humana."],
  ["score:calls", "Enviar transcrições de vendas para avaliação."],
] as const;

export const MCP_TOOLS = [
  { name: "get_operation_overview", does: "Resumo da operação.", scope: "read" },
  { name: "get_state_of_work", does: "O relatório State of Work, na versão atual ou em outra.", scope: "read" },
  { name: "list_opportunities", does: "Oportunidades ordenadas, com destino e valor.", scope: "read" },
  { name: "get_benchmarks", does: "Referências de mercado por indicador, setor e porte.", scope: "read" },
  { name: "get_monitoring", does: "Agenda, alertas abertos e indicadores recentes.", scope: "read" },
  { name: "get_operating_graph", does: "Processos, etapas, sistemas e papéis.", scope: "read" },
  { name: "get_run", does: "Situação e passos de uma auditoria.", scope: "read" },
  { name: "list_pending_approvals", does: "Aprovações à espera de uma pessoa. Só consulta.", scope: "read" },
  { name: "ask_fde", does: "Resposta em texto sobre a sua operação.", scope: "read" },
  { name: "get_ai_inventory", does: "Agentes, conectores e chaves em uso.", scope: "read" },
  { name: "list_policies", does: "Regras que limitam os agentes.", scope: "read" },
  { name: "start_audit", does: "Inicia uma auditoria.", scope: "run:audit" },
  { name: "score_sales_call", does: "Avalia uma reunião por SPIN e MEDDPICC.", scope: "score:calls" },
] as const;

export const REST_ENDPOINTS = [
  { method: "GET", path: "/api/v1/overview", does: "Resumo da operação.", scope: "read" },
  { method: "GET", path: "/api/v1/opportunities", does: "Oportunidades ordenadas.", scope: "read" },
  { method: "GET", path: "/api/v1/graph", does: "Grafo da operação.", scope: "read" },
  { method: "GET", path: "/api/v1/roi", does: "Retorno medido até agora.", scope: "read" },
  { method: "GET", path: "/api/v1/approvals", does: "Aprovações pendentes. Só consulta.", scope: "read" },
  { method: "POST", path: "/api/v1/ask", does: "Pergunta ao agente, com até 2.000 caracteres.", scope: "read" },
  { method: "GET", path: "/api/v1/runs", does: "Lista de auditorias.", scope: "read" },
  { method: "POST", path: "/api/v1/runs", does: "Inicia uma auditoria.", scope: "run:audit" },
  { method: "GET", path: "/api/v1/runs/{id}", does: "Situação e passos de uma auditoria.", scope: "read" },
] as const;
