import { eq, inArray } from "drizzle-orm";
import { opportunities } from "@/lib/db/schema";
import { requestApproval } from "@/lib/governance/approvals";
import { audit } from "@/lib/governance/audit";
import { brl, pct } from "@/lib/format";
import { automations } from "@/lib/automations";
import type { GraphNode } from "../types";

/** Gross addressable cost, base scenario: never call it savings (AGENTS.md rule 5). */
const grossCost = (v: string | null | undefined) =>
  v == null ? "custo bruto não calculado" : `custo endereçável bruto de ~${brl(Number(v))}/mês`;

export const approvePlan: GraphNode = {
  id: "approve_plan",
  requires: "runs:create",
  async run(state, ctx) {
    let opportunityId = state.selectedOpportunityId;
    if (!opportunityId) {
      const rows = state.opportunityIds?.length
        ? await ctx.db
            .select()
            .from(opportunities)
            .where(inArray(opportunities.id, state.opportunityIds))
        : [];
      const byId = new Map(rows.map((r) => [r.id, r]));
      const candidates = (state.opportunityIds ?? []).filter((id) => {
        const key = byId.get(id)?.automationKey;
        return key && automations[key];
      });
      // prefer an automation with labeled data so it can be eval-gated
      opportunityId =
        candidates.find((id) => {
          const key = byId.get(id)!.automationKey!;
          return automations[key].hasLabels;
        }) ?? candidates[0];
    }
    if (!opportunityId) {
      return {
        fail: "no opportunity with an automation to approve",
        state,
      };
    }
    const [opp] = await ctx.db
      .select()
      .from(opportunities)
      .where(eq(opportunities.id, opportunityId))
      .limit(1);
    const rationale = `Oportunidade "${opp?.title}" selecionada: ${grossCost(opp?.monthlyValueBrl)}, esforço ${opp?.effort ?? "?"}, risco ${opp?.risk ?? "?"}, automação ${opp?.automationKey ?? "nenhuma"}${automations[opp?.automationKey ?? ""]?.hasLabels ? " (com dados rotulados para eval)" : ""}.`;
    await audit(ctx.db, ctx.actor, "plan.proposed", opportunityId, {
      rationale,
    });
    const approval = await requestApproval(ctx.db, ctx.actor, {
      subjectType: "plan",
      subjectId: opportunityId,
      summary: `Aprovar plano de automação: ${opp?.title ?? opportunityId} (${grossCost(opp?.monthlyValueBrl)})`,
      payload: { opportunityId, rationale },
      runId: state.runId,
      now: ctx.now(),
    });
    const summary = `Plano proposto: ${opp?.title ?? opportunityId} (${grossCost(opp?.monthlyValueBrl)}). Aguarda uma pessoa aprovar.`;
    return {
      pause: true,
      approvalId: approval.id,
      resumeTo: "design",
      state: {
        ...state,
        selectedOpportunityId: opportunityId,
        approvals: { ...state.approvals, approve_plan: approval.id },
        stepSummaries: { ...state.stepSummaries, approve_plan: summary },
        log: [...state.log, "approve_plan: aguardando aprovação do plano"],
      },
    };
  },
};

export const approveDeploy: GraphNode = {
  id: "approve_deploy",
  requires: "runs:create",
  async run(state, ctx) {
    const approval = await requestApproval(ctx.db, ctx.actor, {
      subjectType: "action",
      subjectId: state.selectedOpportunityId ?? "",
      summary: `Aprovar a implantação do agente (${pct(state.evalPassRate ?? 0)} de acerto na avaliação)`,
      payload: {
        opportunityId: state.selectedOpportunityId,
        evalResultId: state.evalResultId,
      },
      runId: state.runId,
      now: ctx.now(),
    });
    const summary = `Implantação à espera de aprovação (${pct(state.evalPassRate ?? 0)} de acerto na avaliação).`;
    return {
      pause: true,
      approvalId: approval.id,
      resumeTo: "deploy",
      state: {
        ...state,
        approvals: { ...state.approvals, approve_deploy: approval.id },
        stepSummaries: { ...state.stepSummaries, approve_deploy: summary },
        log: [...state.log, "approve_deploy: aguardando aprovação de deploy"],
      },
    };
  },
};
