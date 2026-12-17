import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { z } from "zod";
import type { Actor } from "@/lib/governance/rbac";
import { assertCan } from "@/lib/governance/rbac";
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

const NO_DECISIONS_NOTE =
  "Decisões de aprovação (aprovar/rejeitar) NÃO são expostas via MCP — um humano decide no console.";

export function createMcpServer(actor: Actor): McpServer {
  const server = new McpServer({ name: "forward", version: "0.1.0" });

  server.registerTool(
    "get_operation_overview",
    {
      title: "Visão geral da operação",
      description:
        "KPIs da operação do cliente: ROI, run mais recente, aprovações pendentes e top oportunidades.",
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => ({ content: [{ type: "text", text: JSON.stringify(await overview(actor)) }] }),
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
    async () => ({ content: [{ type: "text", text: JSON.stringify(await listOpportunities(actor)) }] }),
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
    async ({ runId }) => ({
      content: [{ type: "text", text: JSON.stringify(await getRun(actor, runId)) }],
    }),
  );

  server.registerTool(
    "list_pending_approvals",
    {
      title: "Aprovações pendentes",
      description: `Lista aprovações humanas pendentes. ${NO_DECISIONS_NOTE}`,
      inputSchema: {},
      annotations: { readOnlyHint: true },
    },
    async () => ({
      content: [
        { type: "text", text: JSON.stringify(await listApprovals(actor, "pending")) },
      ],
    }),
  );

  server.registerTool(
    "ask_fde",
    {
      title: "Pergunte ao AI FDE",
      description:
        "Pergunta em linguagem natural sobre gargalos, ROI e prioridades de automação. Responde em pt-BR com dados reais da operação.",
      inputSchema: { question: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ question }) => ({
      content: [{ type: "text", text: JSON.stringify(await askFde(actor, question)) }],
    }),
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
    async () => ({
      content: [
        { type: "text", text: JSON.stringify(await getAiInventory(actor)) },
      ],
    }),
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
    async () => ({
      content: [
        { type: "text", text: JSON.stringify(await listPolicies(actor)) },
      ],
    }),
  );

  server.registerTool(
    "start_audit",
    {
      title: "Iniciar auditoria",
      description:
        "Inicia o loop de auditoria (discover→map→prioritize). Requer papel operator+. Pausa na primeira aprovação humana.",
      inputSchema: { briefingId: z.string().optional() },
      annotations: { readOnlyHint: false, destructiveHint: false },
    },
    async ({ briefingId }) => {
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
