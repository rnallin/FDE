import { eq } from "drizzle-orm";
import {
  opportunities,
  evalSets,
  evalCases,
  evalResults,
  agents,
  usageEvents,
  runs,
  orgLearnings,
} from "@/lib/db/schema";
import { automations, type Automation } from "@/lib/automations";
import { runEval, persistEvalResult } from "@/lib/evals/harness";
import { num, pct } from "@/lib/format";
import { processCostBasis } from "@/lib/audit/process";
import { summarizeRoi } from "@/lib/roi/metrics";
import { audit } from "@/lib/governance/audit";
import { upsertNode } from "../graphBuilder";
import { loadDatasetRows } from "../datasets";
import type { GraphNode, RunState, HarnessContext } from "../types";

/** Minimum eval pass rate for a deploy (AGENTS.md rule 7). */
const PASS_THRESHOLD = 0.9;

const DEPARTMENT_BY_AUTOMATION: Record<string, string> = {
  ap_invoice_triage: "Finanças",
  ticket_triage: "Suporte",
  order_expedite: "Operações",
};

async function selectedOpportunity(ctx: HarnessContext, state: RunState) {
  if (!state.selectedOpportunityId) return null;
  const [opp] = await ctx.db
    .select()
    .from(opportunities)
    .where(eq(opportunities.id, state.selectedOpportunityId))
    .limit(1);
  return opp ?? null;
}

function labeledRows(
  ctx: HarnessContext,
  state: RunState,
  automation: Automation,
): Promise<Record<string, unknown>[]> {
  const matches = automation.labels?.matches;
  if (!matches) return Promise.resolve([]);
  return loadDatasetRows(ctx, state.snapshot, matches);
}

export const design: GraphNode = {
  id: "design",
  requires: "opportunities:update",
  async run(state, ctx) {
    const opp = await selectedOpportunity(ctx, state);
    if (!opp?.automationKey) return { fail: "no automation selected", state };
    const automation = automations[opp.automationKey];
    if (!automation) return { fail: `unknown automation ${opp.automationKey}`, state };
    if (!automation.hasLabels || !automation.labels) {
      return {
        next: "improve",
        state: {
          ...state,
          recommendations: [
            ...(state.recommendations ?? []),
            `automation ${opp.automationKey} has no labeled dataset; skipping eval`,
          ],
          stepSummaries: {
            ...state.stepSummaries,
            design: `Automação ${opp.automationKey} sem dados rotulados — eval pulado.`,
          },
          log: [...state.log, "design: sem dados rotulados, eval pulado"],
        },
      };
    }
    await ctx.db
      .update(opportunities)
      .set({ status: "in_eval" })
      .where(eq(opportunities.id, opp.id));
    const rows = await labeledRows(ctx, state, automation);
    const cases = automation.labels.toCases(rows);
    const [set] = await ctx.db
      .insert(evalSets)
      .values({
        orgId: ctx.actor.orgId,
        opportunityId: opp.id,
        name: `${opp.automationKey} eval`,
      })
      .returning({ id: evalSets.id });
    for (const c of cases) {
      await ctx.db.insert(evalCases).values({
        evalSetId: set.id,
        orgId: ctx.actor.orgId,
        input: c.input,
        expected: c.expected,
      });
    }
    return {
      next: "eval",
      state: {
        ...state,
        evalSetId: set.id,
        stepSummaries: {
          ...state.stepSummaries,
          design: `Avaliação montada com ${cases.length} casos rotulados.`,
        },
        log: [...state.log, `design: eval set com ${cases.length} casos`],
      },
    };
  },
};

export const evalNode: GraphNode = {
  id: "eval",
  requires: "opportunities:update",
  async run(state, ctx) {
    const opp = await selectedOpportunity(ctx, state);
    if (!opp?.automationKey || !state.evalSetId) {
      return { fail: "eval missing opportunity or eval set", state };
    }
    const automation = automations[opp.automationKey];
    const cases = await ctx.db
      .select()
      .from(evalCases)
      .where(eq(evalCases.evalSetId, state.evalSetId));
    const outcome = runEval({
      automation,
      cases: cases.map((c) => ({ input: c.input, expected: c.expected })),
      k: 3,
    });
    const resultId = await persistEvalResult(ctx.db, {
      orgId: ctx.actor.orgId,
      evalSetId: state.evalSetId,
      runId: state.runId,
      k: 3,
      outcome,
    });
    const passed = outcome.passRate >= PASS_THRESHOLD;
    const rationale = `${pct(outcome.passRate)} de acerto em ${cases.length} casos (mínimo: ${pct(PASS_THRESHOLD)}). ${passed ? "Segue para a aprovação da implantação." : "Implantação bloqueada até revisar as falhas."}`;
    await audit(ctx.db, ctx.actor, "eval.completed", resultId, {
      rationale,
      passRate: outcome.passRate,
      passAtK: outcome.passAtK,
      threshold: PASS_THRESHOLD,
      passed,
    });
    const nextState = {
      ...state,
      evalResultId: resultId,
      evalPassRate: outcome.passRate,
      stepSummaries: { ...state.stepSummaries, eval: rationale },
      log: [
        ...state.log,
        `eval: pass_rate=${outcome.passRate.toFixed(2)} pass@3=${outcome.passAtK.toFixed(2)}`,
      ],
    };
    if (!passed) {
      return {
        next: "improve",
        state: {
          ...nextState,
          recommendations: [
            ...(state.recommendations ?? []),
            `acerto de ${pct(outcome.passRate)}, abaixo do mínimo: revisar as falhas antes de implantar`,
          ],
        },
      };
    }
    return { next: "approve_deploy", state: nextState };
  },
};

export const deploy: GraphNode = {
  id: "deploy",
  requires: "opportunities:update",
  async run(state, ctx) {
    const opp = await selectedOpportunity(ctx, state);
    if (!opp?.automationKey) return { fail: "no automation selected", state };
    const [agent] = await ctx.db
      .insert(agents)
      .values({
        orgId: ctx.actor.orgId,
        opportunityId: opp.id,
        automationKey: opp.automationKey,
        status: "shadow",
      })
      .returning({ id: agents.id });
    await audit(ctx.db, ctx.actor, "agent.deployed_shadow", agent.id, {
      automationKey: opp.automationKey,
    });
    await ctx.db
      .update(agents)
      .set({ status: "active" })
      .where(eq(agents.id, agent.id));
    await audit(ctx.db, ctx.actor, "agent.activated", agent.id);
    await ctx.db
      .update(opportunities)
      .set({ status: "deployed" })
      .where(eq(opportunities.id, opp.id));
    await upsertNode(ctx.db, {
      orgId: ctx.actor.orgId,
      runId: state.runId,
      kind: "agent",
      key: agent.id,
      label: automations[opp.automationKey].name,
      props: { automationKey: opp.automationKey, status: "active" },
    });
    return {
      next: "observe",
      state: {
        ...state,
        agentId: agent.id,
        stepSummaries: {
          ...state.stepSummaries,
          deploy: `Agente ${automations[opp.automationKey].name} ativo em produção.`,
        },
        log: [...state.log, `deploy: agente ${agent.id} ativo`],
      },
    };
  },
};

export const observe: GraphNode = {
  id: "observe",
  requires: "read",
  async run(state, ctx) {
    const opp = await selectedOpportunity(ctx, state);
    if (!opp?.automationKey) return { fail: "no automation deployed", state };
    const automation = automations[opp.automationKey];
    const rows = await labeledRows(ctx, state, automation);
    const inputs = automation.labels
      ? automation.labels.toCases(rows).map((c) => c.input)
      : rows;
    const proc = state.snapshot?.processes.find(
      (p) => p.key === opp.processKey,
    );
    // same basis as the diagnosis: loop steps do not happen on every item
    const baselineMinutes = proc ? processCostBasis(proc).automatableMinutes : 0;
    let automated = 0;
    for (const input of inputs) {
      const out = automation.run(input);
      if (automation.handledWithoutHuman?.(out) ?? true) automated++;
    }
    const department = DEPARTMENT_BY_AUTOMATION[opp.automationKey] ?? "Geral";
    await ctx.db.insert(usageEvents).values({
      orgId: ctx.actor.orgId,
      runId: state.runId ?? null,
      department,
      kind: "automation",
      model: opp.automationKey,
      items: automated,
      itemsReceived: inputs.length,
      minutesSaved: String(automated * baselineMinutes),
    });
    const [run] = await ctx.db
      .select({ createdAt: runs.createdAt })
      .from(runs)
      .where(eq(runs.id, state.runId ?? ""))
      .limit(1);
    const roi = await summarizeRoi(
      ctx.db,
      ctx.actor,
      { from: run?.createdAt ?? ctx.now(), to: ctx.now() },
    );
    const summary = `No histórico da empresa, ${automated} de ${inputs.length} itens resolvidos sem intervenção (${num(roi?.hoursSaved ?? 0)} h liberadas).`;
    return {
      next: "improve",
      state: {
        ...state,
        roi,
        stepSummaries: { ...state.stepSummaries, observe: summary },
        log: [...state.log, `observe: ${summary}`],
      },
    };
  },
};

export const improve: GraphNode = {
  id: "improve",
  requires: "read",
  async run(state, ctx) {
    const recs = [...(state.recommendations ?? [])];
    const addLearning = async (
      kind: "eval_failure" | "rejection" | "expiry" | "insight" | "policy_block",
      content: string,
    ) => {
      await ctx.db.insert(orgLearnings).values({
        orgId: ctx.actor.orgId,
        runId: state.runId ?? null,
        kind,
        content,
      });
    };
    if (state.evalResultId) {
      const [res] = await ctx.db
        .select()
        .from(evalResults)
        .where(eq(evalResults.id, state.evalResultId))
        .limit(1);
      const failures = (res?.failures as { items?: Array<{ field: string }> })
        ?.items;
      if (failures?.length) {
        const fields = [...new Set(failures.map((f) => f.field))];
        recs.push(`revisar as falhas da avaliação nos campos: ${fields.join(", ")}`);
        await addLearning(
          "eval_failure",
          `A avaliação falhou nos campos: ${fields.join(", ")} (acerto de ${res ? pct(Number(res.passRate)) : "?"}).`,
        );
      }
    }
    const remaining = (state.opportunityIds ?? []).filter(
      (id) => id !== state.selectedOpportunityId,
    );
    if (remaining.length) {
      recs.push(`tratar as oportunidades que restam: ${remaining.length}`);
      await addLearning(
        "insight",
        `Oportunidades que restam depois do ciclo: ${remaining.length}.`,
      );
    }
    if (state.roi && state.roi.itemsProcessed > 0) {
      await addLearning(
        "insight",
        `O ciclo automatizou ${state.roi.itemsProcessed} itens (${num(state.roi.hoursSaved)} h liberadas).`,
      );
    }
    const summary = `Recomendações para o próximo ciclo: ${recs.length}.`;
    return {
      next: "done",
      state: {
        ...state,
        recommendations: recs,
        stepSummaries: { ...state.stepSummaries, improve: summary },
        log: [...state.log, "improve: recomendações geradas"],
      },
    };
  },
};

export const automationsByKey: Record<string, Automation> = automations;
