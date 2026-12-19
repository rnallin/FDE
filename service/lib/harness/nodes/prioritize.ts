import { z } from "zod";
import { and, eq } from "drizzle-orm";
import {
  opportunities,
  graphEdges,
  graphNodes,
  orgLearnings,
} from "@/lib/db/schema";
import { audit } from "@/lib/governance/audit";
import { resolveHourlyCost } from "@/lib/roi/hourly";
import { brl, num } from "@/lib/format";
import { processCostBasis } from "@/lib/audit/process";
import { upsertNode } from "../graphBuilder";
import { AUDIT_SYSTEM } from "@/lib/agent/prompts";
import type { GraphNode } from "../types";
import type { ProcessSnapshot } from "@/lib/connectors/types";

const AUTOMATION_BY_PROCESS: Record<string, string> = {
  ap_invoice_triage: "ap_invoice_triage",
  support_triage: "ticket_triage",
  order_expedite: "order_expedite",
};

const EFFORT_WEIGHT = { S: 1, M: 2, L: 3 } as const;
type Bucket = "delete" | "plain_code" | "agent" | "human";

const copySchema = z.object({
  title: z.string(),
  description: z.string(),
});

function effortFor(hours: number): "S" | "M" | "L" {
  if (hours < 30) return "S";
  if (hours < 120) return "M";
  return "L";
}

async function opportunityCopy(
  ctx: Parameters<GraphNode["run"]>[1],
  runId: string | undefined,
  proc: ProcessSnapshot,
  bucket: Bucket,
  hours: number,
  value: number,
  stepName?: string,
): Promise<{ title: string; description: string }> {
  const { object } = await ctx.model.generateObject({
    task: "classify",
    schema: copySchema,
    system: AUDIT_SYSTEM,
    prompt: `Escreva em português (pt-BR) um título e uma descrição curtos para a oportunidade: processo ${proc.name}${stepName ? `, etapa "${stepName}"` : ""}, bucket ${bucket}, ${num(hours)}h/mês em etapas endereçáveis, custo endereçável bruto de ${brl(value)}/mês (não é economia: depende da taxa de captura).`,
    db: ctx.db,
    orgId: ctx.actor.orgId,
    runId,
    mock: () =>
      bucket === "delete"
        ? {
            title: `Eliminar etapa "${stepName ?? "sem valor"}" em ${proc.name}`,
            description: `A etapa "${stepName}" do processo ${proc.name} não agrega valor e pode ser eliminada: ~${num(hours)}h/mês (≈${brl(value)}).`,
          }
        : {
            title: `Automatizar ${proc.name}`,
            description: `Etapas automatizáveis (código simples + agente) do processo ${proc.name} consomem ~${num(hours)}h/mês (≈${brl(value)}/mês de custo endereçável bruto; a economia depende da taxa de captura).`,
          },
  });
  return object;
}

export const prioritize: GraphNode = {
  id: "prioritize",
  requires: "runs:create",
  async run(state, ctx) {
    if (!state.snapshot) return { fail: "no snapshot", state };
    const hourly = (
      await resolveHourlyCost(ctx.db, ctx.actor.orgId, state.briefingId)
    ).valueBrl;

    const rejectedLearnings = await ctx.db
      .select({ content: orgLearnings.content })
      .from(orgLearnings)
      .where(eq(orgLearnings.orgId, ctx.actor.orgId));
    const rejectedKeys = new Set(
      rejectedLearnings
        .filter((l) => l.content.includes("rejeitada"))
        .map((l) => /\(processo ([^)]+)\)/.exec(l.content)?.[1])
        .filter((k): k is string => Boolean(k)),
    );

    const scored: Array<{ id: string; score: number; valueBrl: number; processKey: string }> = [];
    for (const proc of state.snapshot.processes) {
      // loop/exception steps stay out until a return rate is measured
      const basis = processCostBasis(proc);
      const autoMinutes = basis.automatableMinutes;
      const deleteSteps = basis.deleteSteps;
      const autoHours = (autoMinutes * proc.volumePerMonth) / 60;

      if (autoHours > 0) {
        const value = autoHours * hourly;
        const effort = effortFor(autoHours);
        const automationKey = AUTOMATION_BY_PROCESS[proc.key] ?? null;
        // a process with only fixed rules needs no model (and costs less to run)
        const bucket = basis.automatableBucket;
        const copy = await opportunityCopy(
          ctx,
          state.runId,
          proc,
          bucket,
          autoHours,
          value,
        );
        const [row] = await ctx.db
          .insert(opportunities)
          .values({
            orgId: ctx.actor.orgId,
            runId: state.runId ?? null,
            title: copy.title,
            description: copy.description,
            processKey: proc.key,
            bucket,
            monthlyHoursSaved: autoHours.toFixed(2),
            monthlyValueBrl: value.toFixed(2),
            effort,
            risk: automationKey ? "low" : "medium",
            automationKey,
          })
          .returning({ id: opportunities.id });
        scored.push({ id: row.id, score: value / EFFORT_WEIGHT[effort], valueBrl: value, processKey: proc.key });
        const nodeId = await upsertNode(ctx.db, {
          orgId: ctx.actor.orgId,
          runId: state.runId,
          kind: "opportunity",
          key: row.id,
          label: copy.title,
          props: { valueBrl: value, hours: autoHours },
        });
        const [pn] = await ctx.db
          .select({ id: graphNodes.id })
          .from(graphNodes)
          .where(
            and(
              eq(graphNodes.orgId, ctx.actor.orgId),
              eq(graphNodes.kind, "process"),
              eq(graphNodes.key, proc.key),
            ),
          )
          .limit(1);
        if (pn) {
          await ctx.db.insert(graphEdges).values({
            orgId: ctx.actor.orgId,
            fromId: nodeId,
            toId: pn.id,
            kind: "automates",
          });
        }
      }

      for (const step of deleteSteps) {
        const hours = (step.minutes * proc.volumePerMonth) / 60;
        if (hours <= 0) continue;
        const value = hours * hourly;
        const copy = await opportunityCopy(
          ctx,
          state.runId,
          proc,
          "delete",
          hours,
          value,
          step.name,
        );
        const effort = "S" as const;
        const [row] = await ctx.db
          .insert(opportunities)
          .values({
            orgId: ctx.actor.orgId,
            runId: state.runId ?? null,
            title: copy.title,
            description: copy.description,
            processKey: proc.key,
            bucket: "delete",
            monthlyHoursSaved: hours.toFixed(2),
            monthlyValueBrl: value.toFixed(2),
            effort,
            risk: "low",
          })
          .returning({ id: opportunities.id });
        scored.push({ id: row.id, score: value / EFFORT_WEIGHT[effort], valueBrl: value, processKey: proc.key });
      }
    }

    const demoted: string[] = [];
    const ranked = scored
      .sort((a, b) => {
        const da = rejectedKeys.has(a.processKey) ? 0.5 : 1;
        const dbv = rejectedKeys.has(b.processKey) ? 0.5 : 1;
        if (da !== dbv) demoted.push(a.processKey);
        return b.score * dbv - a.score * da;
      })
      .map((s) => s.id);
    const top = scored.find((s) => s.id === ranked[0]);
    const rationale = `Ranqueadas ${ranked.length} oportunidades por valor/effort (R$/mês ÷ esforço). Topo: ${top ? `score ${top.score.toFixed(0)} (custo endereçável bruto ${brl(top.valueBrl)}/mês)` : "nenhuma"}.${rejectedKeys.size ? ` Processos com rejeição anterior foram rebaixados: ${[...rejectedKeys].join(", ")}.` : ""}`;
    await audit(ctx.db, ctx.actor, "run.node.prioritize", state.runId, {
      rationale,
      ranked: ranked.length,
      demotedProcesses: [...rejectedKeys],
      hourlyCostBrl: hourly,
    });
    const summary = `${ranked.length} oportunidades ranqueadas; topo com custo endereçável bruto de ~${brl(top ? top.valueBrl : 0)}/mês.${rejectedKeys.size ? " Rejeitadas antes foram rebaixadas." : ""}`;
    return {
      next: "approve_plan",
      state: {
        ...state,
        opportunityIds: ranked,
        stepSummaries: { ...state.stepSummaries, prioritize: summary },
        log: [...state.log, `prioritize: ${summary}`],
      },
    };
  },
};
