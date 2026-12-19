import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import type { Actor, ApiScope } from "@/lib/governance/rbac";
import { assertCan, assertScope } from "@/lib/governance/rbac";
import { getDb } from "@/lib/db/client";
import { publicError } from "@/lib/errors";
import { getStateOfWork } from "@/lib/services/reports";
import { listBenchmarks } from "@/lib/services/benchmarks";
import { scoreTranscript, transcriptInput } from "@/lib/services/sales";
import {
  overview,
  listOpportunities,
  getGraph,
  getRun,
  listApprovals,
  askFde,
  startAudit,
} from "@/lib/services/runs";
import { getAiInventory, listPolicies } from "@/lib/services/policies";
import { kpiHistory, listAlerts } from "@/lib/services/monitoring";

const NO_DECISIONS_NOTE =
  "Decisões de aprovação (aprovar/rejeitar) NÃO são expostas via MCP — um humano decide no console.";

export function createMcpServer(actor: Actor): McpServer {
  const server = new McpServer({ name: "forward", version: "0.2.0" });
  // A thrown message goes to the client as it is: only the ones we wrote may leave.
  const register = server.registerTool.bind(server) as (...a: unknown[]) => unknown;
  server.registerTool = ((name: string, config: unknown, run: (...a: unknown[]) => unknown) =>
    register(name, config, async (...args: unknown[]) => {
      try {
        return await run(...args);
      } catch (e) {
        throw new Error(publicError(e).message);
      }
    })) as typeof server.registerTool;
  // API keys carry scopes; every tool checks its own (users pass through).
  const need = (scope: ApiScope) => assertScope(actor, scope);
  const text = (data: unknown) => ({
    content: [{ type: "text" as const, text: JSON.stringify(data) }],
  });

  server.registerTool(
    "get_operation_overview",
    {
      title: "Visão geral da operação",
      description:
        "KPIs da operação do cliente: ROI, run mais recente, aprovações pendentes e top oportunidades.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      return text(await overview(actor));
    },
  );

  server.registerTool(
    "list_opportunities",
    {
      title: "Oportunidades ranqueadas",
      description:
        "Oportunidades de automação do último run, ranqueadas por R$/mês.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      return text(await listOpportunities(actor));
    },
  );

  server.registerTool(
    "get_operating_graph",
    {
      title: "Operating Graph (resumo)",
      description:
        "Resumo do grafo da operação: contagens por tipo de nó e aresta, e processos com suas etapas (não retorna o dump completo).",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      const { nodes, edges } = await getGraph(actor);
      const count = <T extends { kind: string }>(arr: T[]) =>
        arr.reduce<Record<string, number>>((m, x) => {
          m[x.kind] = (m[x.kind] ?? 0) + 1;
          return m;
        }, {});
      const procs = nodes
        .filter((n) => n.kind === "process")
        .map((p) => ({
          key: p.key,
          name: p.label,
          steps: nodes.filter(
            (n) => n.kind === "step" && n.key.startsWith(`${p.key}:`),
          ).length,
        }));
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              nodesByKind: count(nodes),
              edgesByKind: count(edges),
              processes: procs,
            }),
          },
        ],
      };
    },
  );

  server.registerTool(
    "get_run",
    {
      title: "Status de um run de auditoria",
      description: "Status, nó atual e passos de um run pelo id.",
      inputSchema: { runId: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ runId }) => {
      need("read");
      return text(await getRun(actor, runId));
    },
  );

  server.registerTool(
    "list_pending_approvals",
    {
      title: "Aprovações pendentes",
      description: `Lista aprovações humanas pendentes. ${NO_DECISIONS_NOTE}`,
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      return text(await listApprovals(actor, "pending"));
    },
  );

  server.registerTool(
    "ask_fde",
    {
      title: "Pergunte ao AI FDE",
      description:
        "Pergunta em linguagem natural sobre gargalos, ROI e prioridades de automação. Responde em pt-BR com dados reais da operação.",
      inputSchema: { question: z.string().max(2000) },
      annotations: { readOnlyHint: true },
    },
    async ({ question }) => {
      need("read");
      return text(await askFde(actor, question));
    },
  );

  server.registerTool(
    "get_ai_inventory",
    {
      title: "Inventário de IA",
      description:
        "Conectores e suas ferramentas (read/write), agentes com nível de autonomia, API keys e eventos de segurança dos últimos 30 dias.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      return text(await getAiInventory(actor));
    },
  );

  server.registerTool(
    "list_policies",
    {
      title: "Políticas de guarda",
      description:
        "Lista as políticas JSON (policy-as-code) do tenant. Edição só no console — MCP é read-only para políticas.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      return text(await listPolicies(actor));
    },
  );

  server.registerTool(
    "start_audit",
    {
      title: "Iniciar auditoria",
      description:
        "Inicia o loop de auditoria (discover→map→diagnose→prioritize). Requer papel operator+ e o escopo run:audit. Pausa na primeira aprovação humana.",
      inputSchema: { briefingId: z.string().optional() },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ briefingId }) => {
      need("run:audit");
      assertCan(actor, "runs:create");
      const run = await startAudit(actor, briefingId);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ id: run.id, status: run.status }),
          },
        ],
      };
    },
  );

  server.registerTool(
    "get_state_of_work",
    {
      title: "State of Work da operação",
      description:
        "Relatório State of Work mais recente (ou a versão pedida): indicadores por processo calculados em código, custo endereçável bruto anual em três cenários, premissas com fonte, etapas ainda não quantificadas e comparação com benchmarks de mercado. Valores em R$ não são economia.",
      inputSchema: { version: z.number().int().positive().optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ version }) => {
      need("read");
      return text(await getStateOfWork(actor, { version }));
    },
  );

  server.registerTool(
    "get_monitoring",
    {
      title: "Monitoramento: alertas e indicadores",
      description:
        "Alertas abertos e a última medição de cada indicador (valor, referência do State of Work, situação), com a série dos últimos 90 dias. Só leitura: a agenda e os alertas são tratados no console.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => {
      need("read");
      const [alerts, kpis] = await Promise.all([listAlerts(actor, "open"), kpiHistory(actor)]);
      return text({ alerts, kpis });
    },
  );

  server.registerTool(
    "get_benchmarks",
    {
      title: "Benchmarks de mercado",
      description:
        "Benchmarks públicos (p25/p50/p75 por ano, setor e porte) de um vertical, com fontes e licença, a partir dos relatórios State of Work do Forward Research.",
      inputSchema: {
        vertical: z.string().min(1).max(50),
        indicatorId: z.string().min(1).max(100).optional(),
      },
      annotations: { readOnlyHint: true },
    },
    async ({ vertical, indicatorId }) => {
      need("read");
      const { db } = await getDb();
      return text(await listBenchmarks(db, vertical, indicatorId));
    },
  );

  server.registerTool(
    "score_sales_call",
    {
      title: "Auditar call de vendas (SPIN e MEDDPICC)",
      description:
        "Guarda a transcrição (VTT ou TXT, uma fala por linha 'Pessoa: texto') e devolve métricas calculadas em código (fala do vendedor, perguntas, maior monólogo) e rótulos SPIN por pergunta e MEDDPICC 0–2. Calls com suspeita de injeção voltam com needsReview. Requer o escopo score:calls.",
      inputSchema: transcriptInput.shape,
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async (input) => {
      need("score:calls");
      const { id, metrics, spinCounts, implicationNeedShare, meddpiccScore, gaps, labels, needsReview, questionsTruncated } =
        await scoreTranscript(actor, input);
      return text({ id, metrics, spinCounts, implicationNeedShare, meddpiccScore, gaps, labels, needsReview, questionsTruncated });
    },
  );

  return server;
}

export async function handleMcpRequest(
  req: Request,
  actor: Actor,
): Promise<Response> {
  const server = createMcpServer(actor);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
  });
  await server.connect(transport);
  // Stateless per-request server: do not close() here — that would abort the
  // SSE response body before the client consumes it.
  return transport.handleRequest(req);
}
