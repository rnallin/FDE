import { eq, inArray } from "drizzle-orm";
import { opportunities } from "@/lib/db/schema";
import { requestApproval } from "@/lib/governance/approvals";
import { audit } from "@/lib/governance/audit";
import { automations } from "@/lib/automations";
import type { GraphNode } from "../types";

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
    const rationale = `Oportunidade "${opp?.title}" selecionada: ~R$${opp?.monthlyValueBrl ?? "?"}/mês, esforço ${opp?.effort ?? "?"}, risco ${opp?.risk ?? "?"}, automação ${opp?.automationKey ?? "nenhuma"}${automations[opp?.automationKey ?? ""]?.hasLabels ? " (com dados rotulados para eval)" : ""}.`;
    await audit(ctx.db, ctx.actor, "plan.proposed", opportunityId, {
      rationale,
    });
    const approval = await requestApproval(ctx.db, ctx.actor, {
      subjectType: "plan",
      subjectId: opportunityId,
      summary: `Aprovar plano de automação: ${opp?.title ?? opportunityId} (~R$${opp?.monthlyValueBrl ?? "?"}/mês)`,
      payload: { opportunityId, rationale },
      runId: state.runId,
      now: ctx.now(),
    });
    const summary = `Plano proposto: ${opp?.title ?? opportunityId} (~R$${opp?.monthlyValueBrl ?? "?"}/mês) — aguardando humano.`;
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
      summary: `Aprovar deploy do agente (eval pass_rate=${(state.evalPassRate ?? 0).toFixed(2)})`,
      payload: {
        opportunityId: state.selectedOpportunityId,
        evalResultId: state.evalResultId,
      },
      runId: state.runId,
      now: ctx.now(),
    });
    const summary = `Deploy pendente de aprovação (eval pass_rate=${(state.evalPassRate ?? 0).toFixed(2)}).`;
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
