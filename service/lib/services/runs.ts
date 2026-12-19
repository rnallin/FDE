import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db } from "@/lib/db/client";
import {
  approvals,
  auditLog,
  briefings,
  connectors,
  evalResults,
  agents,
  graphEdges,
  graphNodes,
  opportunities,
  runs,
  runSteps,
  usageEvents,
  orgLearnings,
} from "@/lib/db/schema";
import type { Actor } from "@/lib/governance/rbac";
import { assertCan, ForbiddenError } from "@/lib/governance/rbac";
import { decide, type Decision } from "@/lib/governance/approvals";
import { startRun, runUntilPause, resumeRun } from "@/lib/harness/runner";
import { buildContext, orgModel } from "@/lib/harness/context";
import type { RunState } from "@/lib/harness/types";
import { summarizeRoi } from "@/lib/roi/metrics";
import { audit } from "@/lib/governance/audit";
import { AUDIT_SYSTEM } from "@/lib/agent/prompts";
import { brl, num } from "@/lib/format";

async function db(): Promise<Db> {
  return (await getDb()).db;
}

export async function latestRun(actor: Actor) {
  const d = await db();
  const [run] = await d
    .select()
    .from(runs)
    .where(eq(runs.orgId, actor.orgId))
    .orderBy(desc(runs.createdAt))
    .limit(1);
  return run ?? null;
}

export async function overview(actor: Actor) {
  const d = await db();
  const [briefing] = await d
    .select()
    .from(briefings)
    .where(eq(briefings.orgId, actor.orgId))
    .limit(1);
  const conns = await d
    .select()
    .from(connectors)
    .where(eq(connectors.orgId, actor.orgId));
  const run = await latestRun(actor);
  const pending = await d
    .select()
    .from(approvals)
    .where(
      and(eq(approvals.orgId, actor.orgId), eq(approvals.status, "pending")),
    );
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const roi = await summarizeRoi(d, actor, { from: since, to: new Date() });
  const opps = run
    ? await d
        .select()
        .from(opportunities)
        .where(eq(opportunities.runId, run.id))
        .orderBy(desc(opportunities.monthlyValueBrl))
        .limit(5)
    : [];
  return {
    briefing: briefing ?? null,
    connectorCount: conns.length,
    latestRun: run,
    pendingApprovals: pending.length,
    roi,
    topOpportunities: opps,
  };
}

export async function listOpportunities(actor: Actor, runId?: string) {
  const d = await db();
  const run = runId
    ? (
        await d
          .select()
          .from(runs)
          .where(and(eq(runs.id, runId), eq(runs.orgId, actor.orgId)))
          .limit(1)
      )[0]
    : await latestRun(actor);
  if (!run) return [];
  return d
    .select()
    .from(opportunities)
    .where(
      and(eq(opportunities.runId, run.id), eq(opportunities.orgId, actor.orgId)),
    )
    .orderBy(desc(opportunities.monthlyValueBrl));
}

export async function getGraph(actor: Actor) {
  const d = await db();
  const nodes = await d
    .select()
    .from(graphNodes)
    .where(eq(graphNodes.orgId, actor.orgId));
  const edges = await d
    .select()
    .from(graphEdges)
    .where(eq(graphEdges.orgId, actor.orgId));
  return { nodes, edges };
}

export async function startAudit(actor: Actor, briefingId?: string) {
  assertCan(actor, "runs:create");
  const d = await db();
  let bid = briefingId;
  if (bid) {
    // a briefing id from the caller must belong to the caller's org (rule 4)
    const [own] = await d
      .select({ id: briefings.id })
      .from(briefings)
      .where(and(eq(briefings.id, bid), eq(briefings.orgId, actor.orgId)))
      .limit(1);
    if (!own) throw new ForbiddenError("briefing not found in this organization");
  } else {
    const [b] = await d
      .select()
      .from(briefings)
      .where(eq(briefings.orgId, actor.orgId))
      .orderBy(desc(briefings.createdAt))
      .limit(1);
    bid = b?.id;
  }
  if (!bid) throw new Error("nenhum briefing encontrado");
  const ctx = await buildContext(actor);
  const runId = await startRun(ctx, bid);
  return runUntilPause(ctx, runId);
}

export async function getRun(actor: Actor, id: string) {
  const d = await db();
  const [run] = await d
    .select()
    .from(runs)
    .where(and(eq(runs.id, id), eq(runs.orgId, actor.orgId)))
    .limit(1);
  if (!run) return null;
  const steps = await d
    .select()
    .from(runSteps)
    .where(and(eq(runSteps.runId, id), eq(runSteps.orgId, actor.orgId)));
  return { ...run, steps };
}

export async function listRuns(actor: Actor) {
  const d = await db();
  return d
    .select()
    .from(runs)
    .where(eq(runs.orgId, actor.orgId))
    .orderBy(desc(runs.createdAt))
    .limit(50);
}

export async function listApprovals(
  actor: Actor,
  status?: "pending" | "approved" | "rejected" | "expired",
) {
  const d = await db();
  const conds = [eq(approvals.orgId, actor.orgId)];
  if (status) conds.push(eq(approvals.status, status));
  return d
    .select()
    .from(approvals)
    .where(and(...conds))
    .orderBy(desc(approvals.requestedAt));
}

export async function decideApproval(
  actor: Actor,
  id: string,
  decision: Decision,
) {
  const d = await db();
  const result = await decide(d, actor, id, decision);
  // Rejections and late (expired) decisions also move the run on: it closes or
  // goes to "improve" instead of staying parked in awaiting_approval.
  if (result.runId && result.status !== "pending") {
    const ctx = await buildContext(actor);
    await resumeRun(ctx, result.runId);
  }
  return result;
}

export async function listEvalResults(actor: Actor) {
  const d = await db();
  return d
    .select()
    .from(evalResults)
    .where(eq(evalResults.orgId, actor.orgId))
    .orderBy(desc(evalResults.createdAt))
    .limit(20);
}

export async function roiSummary(actor: Actor) {
  const d = await db();
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  return summarizeRoi(d, actor, { from: since, to: new Date() });
}

export async function listAgents(actor: Actor) {
  const d = await db();
  return d
    .select()
    .from(agents)
    .where(eq(agents.orgId, actor.orgId))
    .orderBy(desc(agents.createdAt));
}

export async function setAgentStatus(
  actor: Actor,
  id: string,
  status: "active" | "paused",
) {
  assertCan(actor, "opportunities:update");
  const d = await db();
  const [agent] = await d
    .select()
    .from(agents)
    .where(and(eq(agents.id, id), eq(agents.orgId, actor.orgId)))
    .limit(1);
  if (!agent) throw new Error("agente não encontrado");
  await d.update(agents).set({ status }).where(eq(agents.id, id));
  await audit(d, actor, `agent.${status === "active" ? "activated" : "paused"}`, id);
  return { ...agent, status };
}

export async function listAudit(actor: Actor, limit = 100, offset = 0) {
  const d = await db();
  return d
    .select()
    .from(auditLog)
    .where(eq(auditLog.orgId, actor.orgId))
    .orderBy(desc(auditLog.createdAt))
    .limit(limit)
    .offset(offset);
}

const askSchema = z.object({
  answer: z.string(),
  highlights: z.array(z.string()),
  suggestedActions: z.array(z.object({ label: z.string(), href: z.string() })),
});

export async function askFde(actor: Actor, question: string) {
  const d = await db();
  const ov = await overview(actor);
  const stats =
    (ov.latestRun?.state as RunState | null)?.graphStats ?? {};
  const pending = await listApprovals(actor, "pending");
  const ctxData = {
    briefing: ov.briefing,
    graphStats: stats,
    topOpportunities: ov.topOpportunities.map((o) => ({
      title: o.title,
      valueBrl: o.monthlyValueBrl,
      hours: o.monthlyHoursSaved,
    })),
    roi: {
      hoursSaved: ov.roi.hoursSaved,
      valueBrl: ov.roi.valueBrl,
      itemsProcessed: ov.roi.itemsProcessed,
    },
    pendingApprovals: pending.length,
    lastRunLog: (ov.latestRun?.state as RunState | null)?.log ?? [],
  };
  const q = question.toLowerCase();
  const model = await orgModel(d, actor.orgId);
  const { object } = await model.generateObject({
    task: "reason",
    schema: askSchema,
    system: `${AUDIT_SYSTEM}\nResponda sempre em português (pt-BR), com números reais do contexto.`,
    prompt: `Pergunta do cliente: ${question}\n\nContexto da operação: ${JSON.stringify(ctxData)}`,
    db: d,
    orgId: actor.orgId,
    mock: () => {
      const topOpp = ov.topOpportunities[0];
      const mostLoops = Object.entries(stats).sort(
        (a, b) => b[1].loopEdges - a[1].loopEdges,
      )[0];
      if (q.includes("gargalo") || q.includes("loop")) {
        return {
          answer: mostLoops
            ? `O maior gargalo está no processo "${mostLoops[0]}": ${mostLoops[1].loopEdges} loops de retrabalho e ${mostLoops[1].totalMinutes} min por ciclo.`
            : "Nenhum loop de retrabalho encontrado nos processos mapeados.",
          highlights: [
            `${Object.keys(stats).length} processos mapeados`,
            mostLoops ? `${mostLoops[1].loopEdges} loops em ${mostLoops[0]}` : "",
          ].filter(Boolean),
          suggestedActions: [
            { label: "Ver grafo da operação", href: "/app/graph" },
          ],
        };
      }
      if (q.includes("roi") || q.includes("economia")) {
        return {
          answer: `No teste com o histórico da empresa, ${ov.roi.itemsProcessed} itens foram resolvidos sem pessoa e ${num(ov.roi.hoursSaved)} h foram liberadas (≈${brl(ov.roi.valueBrl)} de capacidade, que só vira caixa se for realocada).`,
          highlights: [`${brl(ov.roi.valueBrl)} em capacidade liberada`],
          suggestedActions: [{ label: "Ver ROI", href: "/app/roi" }],
        };
      }
      if (q.includes("automatizar") || q.includes("próximo") || q.includes("recomenda")) {
        return {
          answer: topOpp
            ? `Recomendo começar por "${topOpp.title}": ~${topOpp.monthlyHoursSaved}h/mês e ≈R$${Number(topOpp.monthlyValueBrl).toFixed(0)}/mês.`
            : "Ainda não há oportunidades — rode uma auditoria primeiro.",
          highlights: topOpp ? [`R$${Number(topOpp.monthlyValueBrl).toFixed(0)}/mês potenciais`] : [],
          suggestedActions: [
            { label: "Ver oportunidades", href: "/app/opportunities" },
          ],
        };
      }
      return {
        answer: `Visão geral: ${ov.connectorCount} conector(es), ${ov.topOpportunities.length} oportunidades ranqueadas, ${ov.pendingApprovals} aprovações pendentes.`,
        highlights: ov.topOpportunities
          .slice(0, 3)
          .map((o) => `${o.title} — R$${Number(o.monthlyValueBrl).toFixed(0)}/mês`),
        suggestedActions: [
          { label: "Iniciar auditoria", href: "/app" },
          { label: "Ver aprovações", href: "/app/approvals" },
        ],
      };
    },
  });
  await audit(d, actor, "fde.ask", undefined, {
    question: question.slice(0, 500),
  });
  return object;
}

export async function listLearnings(actor: Actor, limit = 20) {
  const d = await db();
  return d
    .select()
    .from(orgLearnings)
    .where(eq(orgLearnings.orgId, actor.orgId))
    .orderBy(desc(orgLearnings.createdAt))
    .limit(limit);
}

export async function usageStats(actor: Actor) {
  const d = await db();
  return d
    .select()
    .from(usageEvents)
    .where(eq(usageEvents.orgId, actor.orgId))
    .orderBy(desc(usageEvents.createdAt))
    .limit(100);
}
