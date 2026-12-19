import { and, eq } from "drizzle-orm";
import {
  runs,
  runSteps,
  approvals,
  orgLearnings,
  opportunities,
} from "@/lib/db/schema";
import { assertCan } from "@/lib/governance/rbac";
import { publicError } from "@/lib/errors";
import { audit } from "@/lib/governance/audit";
import { BudgetExceededError } from "@/lib/governance/budget";
import { raiseAlert } from "@/lib/monitoring/alerts";
import { NODE_GRAPH, START_NODE } from "./nodes";
import type {
  HarnessContext,
  NodeId,
  RunState,
  Transition,
} from "./types";

export type RunRow = typeof runs.$inferSelect;

export async function startRun(
  ctx: HarnessContext,
  briefingId: string,
): Promise<string> {
  assertCan(ctx.actor, "runs:create");
  const state: RunState = { briefingId, log: [] };
  const [run] = await ctx.db
    .insert(runs)
    .values({
      orgId: ctx.actor.orgId,
      briefingId,
      status: "running",
      currentNode: START_NODE,
      state,
      createdBy: ctx.actor.id,
    })
    .returning({ id: runs.id });
  await audit(ctx.db, ctx.actor, "run.started", run.id, { briefingId });
  return run.id;
}

async function loadRun(ctx: HarnessContext, runId: string): Promise<RunRow> {
  const [run] = await ctx.db.select().from(runs).where(eq(runs.id, runId)).limit(1);
  if (!run) throw new Error(`run ${runId} not found`);
  if (run.orgId !== ctx.actor.orgId) {
    throw new Error(`run ${runId} belongs to another org`);
  }
  return run;
}

async function saveRun(
  ctx: HarnessContext,
  runId: string,
  patch: Partial<typeof runs.$inferInsert>,
): Promise<void> {
  await ctx.db
    .update(runs)
    .set({ ...patch, updatedAt: ctx.now() })
    .where(eq(runs.id, runId));
}

async function stepCount(ctx: HarnessContext, runId: string): Promise<number> {
  const rows = await ctx.db
    .select({ id: runSteps.id })
    .from(runSteps)
    .where(eq(runSteps.runId, runId));
  return rows.length;
}

function serializeTransition(t: Transition): Record<string, unknown> {
  if ("fail" in t) return { fail: t.fail };
  if ("pause" in t) return { pause: true, approvalId: t.approvalId, resumeTo: t.resumeTo };
  return { next: t.next };
}

export async function runUntilPause(
  ctx: HarnessContext,
  runId: string,
): Promise<RunRow> {
  let run = await loadRun(ctx, runId);
  while (run.status === "running") {
    const nodeId = run.currentNode as NodeId;
    if (nodeId === "done") {
      await saveRun(ctx, runId, { status: "done" });
      break;
    }
    const node = NODE_GRAPH[nodeId];
    if (!node) {
      await saveRun(ctx, runId, { status: "failed" });
      break;
    }
    if ((await stepCount(ctx, runId)) >= ctx.maxSteps) {
      await saveRun(ctx, runId, { status: "failed" });
      await audit(ctx.db, ctx.actor, "run.failed", runId, {
        reason: "maxSteps exceeded",
      });
      break;
    }
    assertCan(ctx.actor, node.requires ?? "read");
    const state = { ...(run.state as RunState), runId };
    const started = ctx.now();
    let transition: Transition;
    try {
      transition = await node.run(state, ctx);
    } catch (e) {
      // shown to the customer and over MCP: driver errors can quote SQL or addresses
      transition = { fail: publicError(e).message, state };
      if (e instanceof BudgetExceededError) {
        await raiseAlert(ctx.db, run.orgId, {
          kind: "budget",
          severity: "critical",
          title: `Auditoria parada pelo orçamento de LLM: ${e.budget.department}`,
          message: e.message,
          dedupeKey: `run:${runId}`,
        });
      }
    }
    const finished = ctx.now();
    await ctx.db.insert(runSteps).values({
      runId,
      orgId: run.orgId,
      node: nodeId,
      input: state,
      output: {
        ...serializeTransition(transition),
        summary: transition.state.stepSummaries?.[nodeId],
      },
      status: "fail" in transition ? "failed" : "ok",
      error: "fail" in transition ? transition.fail : null,
      startedAt: started,
      finishedAt: finished,
    });
    await audit(ctx.db, ctx.actor, `run.node.${nodeId}`, runId);

    if ("fail" in transition) {
      await saveRun(ctx, runId, {
        status: "failed",
        state: transition.state,
        currentNode: nodeId,
      });
      await audit(ctx.db, ctx.actor, "run.failed", runId, {
        reason: transition.fail,
      });
    } else if ("pause" in transition) {
      const paused: RunState = {
        ...transition.state,
        pausedNode: nodeId,
        pendingApprovalId: transition.approvalId,
        resumeTo: transition.resumeTo,
      };
      await saveRun(ctx, runId, {
        status: "awaiting_approval",
        state: paused,
        currentNode: nodeId,
      });
    } else if (transition.next === "done") {
      await saveRun(ctx, runId, {
        status: "done",
        state: transition.state,
        currentNode: "done",
      });
      await audit(ctx.db, ctx.actor, "run.finished", runId);
    } else {
      await saveRun(ctx, runId, {
        state: transition.state,
        currentNode: transition.next,
      });
    }
    run = await loadRun(ctx, runId);
  }
  return run;
}

export async function resumeRun(
  ctx: HarnessContext,
  runId: string,
): Promise<RunRow> {
  const run = await loadRun(ctx, runId);
  if (run.status !== "awaiting_approval") return run;
  const state = run.state as RunState;
  const approvalId = state.pendingApprovalId;
  if (!approvalId) return run;

  const [approval] = await ctx.db
    .select()
    .from(approvals)
    .where(eq(approvals.id, approvalId))
    .limit(1);
  if (!approval || approval.status === "pending") return run;

  // Claim the run: when two resumes race (double click, cron, job retry) only
  // one leaves awaiting_approval, so no node runs twice.
  const claimed = await ctx.db
    .update(runs)
    .set({ status: "running", updatedAt: ctx.now() })
    .where(and(eq(runs.id, runId), eq(runs.status, "awaiting_approval")))
    .returning({ id: runs.id });
  if (claimed.length === 0) return loadRun(ctx, runId);

  const base: RunState = {
    ...state,
    runId,
    pausedNode: undefined,
    pendingApprovalId: undefined,
    resumeTo: undefined,
  };

  if (approval.status === "approved") {
    await saveRun(ctx, runId, {
      status: "running",
      currentNode: state.resumeTo ?? "done",
      state: { ...base, log: [...base.log, `approval ${approvalId} approved`] },
    });
    return runUntilPause(ctx, runId);
  }
  if (approval.status === "rejected") {
    const [opp] = await ctx.db
      .select({ processKey: opportunities.processKey, title: opportunities.title })
      .from(opportunities)
      .where(eq(opportunities.id, approval.subjectId))
      .limit(1);
    await ctx.db.insert(orgLearnings).values({
      orgId: ctx.actor.orgId,
      runId,
      kind: "rejection",
      content: `Aprovação rejeitada em ${state.pausedNode}: ${opp?.title ?? approval.subjectId}${opp?.processKey ? ` (processo ${opp.processKey})` : ""}`,
    });
  }
  if (approval.status === "expired") {
    await ctx.db.insert(orgLearnings).values({
      orgId: ctx.actor.orgId,
      runId,
      kind: "expiry",
      content: `Aprovação expirada sem decisão em ${state.pausedNode} — SLA de aprovação precisa de dono.`,
    });
  }
  if (approval.status === "rejected" && state.pausedNode === "approve_deploy") {
    await saveRun(ctx, runId, {
      status: "running",
      currentNode: "improve",
      state: {
        ...base,
        recommendations: [
          ...(base.recommendations ?? []),
          "deploy rejeitado — revisão manual necessária",
        ],
        log: [...base.log, "deploy rejected -> improve"],
      },
    });
    return runUntilPause(ctx, runId);
  }
  if (approval.status === "expired") {
    await saveRun(ctx, runId, {
      status: "running",
      currentNode: "improve",
      state: {
        ...base,
        recommendations: [
          ...(base.recommendations ?? []),
          "manual_review: aprovação expirada",
        ],
        log: [...base.log, "approval expired -> improve"],
      },
    });
    return runUntilPause(ctx, runId);
  }
  // rejected at plan stage (or elsewhere) -> done, nothing deployed
  await saveRun(ctx, runId, {
    status: "done",
    currentNode: "done",
    state: {
      ...base,
      log: [...base.log, `approval ${approvalId} rejected — run encerrado`],
    },
  });
  await audit(ctx.db, ctx.actor, "run.finished", runId, {
    reason: "approval rejected",
  });
  return loadRun(ctx, runId);
}
