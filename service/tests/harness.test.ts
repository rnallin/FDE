import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import { testDb, actor, type Db } from "./helpers";
import type { DbHandle } from "@/lib/db/client";
import {
  briefings,
  opportunities,
  graphNodes,
  graphEdges,
  evalResults,
  agents,
  usageEvents,
  runSteps,
  auditLog,
  organization,
} from "@/lib/db/schema";
import { startRun, runUntilPause, resumeRun } from "@/lib/harness/runner";
import type { HarnessContext, RunState } from "@/lib/harness/types";
import { decide } from "@/lib/governance/approvals";
import { ForbiddenError } from "@/lib/governance/rbac";
import { createDemoConnector } from "@/lib/connectors/demo";
import { getModel } from "@/lib/agent/model";
import { encrypt } from "@/lib/governance/crypto";

let handle: DbHandle;
let db: Db;
const owner = actor();
const operator = actor({ role: "operator", id: "op-1" });
let briefingId: string;

function ctx(over: Partial<HarnessContext> = {}): HarnessContext {
  return {
    db,
    actor: owner,
    model: getModel(),
    connectors: [createDemoConnector("demo")],
    now: () => new Date(),
    maxSteps: 50,
    ...over,
  };
}

beforeAll(async () => {
  handle = await testDb();
  db = handle.db;
  process.env.ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const [b] = await db
    .insert(briefings)
    .values({
      orgId: owner.orgId,
      companyName: "Acme Distribuidora",
      pains: "propostas lentas, triagem manual",
      answers: { hourlyCostBrl: 85 },
    })
    .returning({ id: briefings.id });
  briefingId = b.id;
  // prove encrypt works for connector storage path
  void encrypt("{}");
});
afterAll(() => handle.close());

describe("harness end-to-end (demo connector, mock model)", () => {
  it("runs the full loop with two approval gates", async () => {
    const runId = await startRun(ctx(), briefingId);

    let run = await runUntilPause(ctx(), runId);
    expect(run.status).toBe("awaiting_approval");
    expect(run.currentNode).toBe("approve_plan");
    let state = run.state as RunState;
    const planApprovalId = state.pendingApprovalId!;
    expect(planApprovalId).toBeDefined();

    // operator cannot decide approvals
    await expect(
      decide(db, operator, planApprovalId, "approve"),
    ).rejects.toThrow(ForbiddenError);

    await decide(db, actor({ role: "admin", id: "admin-1" }), planApprovalId, "approve");
    run = await resumeRun(ctx(), runId);
    expect(run.status).toBe("awaiting_approval");
    expect(run.currentNode).toBe("approve_deploy");
    state = run.state as RunState;
    expect(state.evalPassRate).toBe(1);

    // resume from a brand-new context object (no in-memory state carried)
    await decide(db, owner, state.pendingApprovalId!, "approve");
    run = await resumeRun(ctx(), runId);
    expect(run.status).toBe("done");
    state = run.state as RunState;

    const opps = await db
      .select()
      .from(opportunities)
      .where(eq(opportunities.orgId, owner.orgId));
    expect(opps.length).toBeGreaterThanOrEqual(3);
    expect(
      opps.every((o) => Number(o.monthlyValueBrl) > 0),
    ).toBe(true);
    const ranked = state.opportunityIds!;
    const valOf = new Map(opps.map((o) => [o.id, Number(o.monthlyValueBrl)]));
    expect(valOf.get(ranked[0])!).toBeGreaterThanOrEqual(
      valOf.get(ranked[ranked.length - 1])!,
    );

    const nodes = await db.select().from(graphNodes).where(eq(graphNodes.orgId, owner.orgId));
    const edges = await db.select().from(graphEdges).where(eq(graphEdges.orgId, owner.orgId));
    expect(nodes.length).toBeGreaterThan(30);
    expect(edges.length).toBeGreaterThan(30);
    expect(nodes.some((n) => n.kind === "opportunity")).toBe(true);
    expect(edges.some((e) => e.kind === "loops_back_to")).toBe(true);

    const [evalRes] = await db.select().from(evalResults);
    expect(Number(evalRes.passRate)).toBe(1);
    expect(Number(evalRes.passAtK)).toBe(1);

    const [agent] = await db.select().from(agents);
    expect(agent.status).toBe("active");
    expect(agent.automationKey).toBe("ticket_triage");

    const usage = await db.select().from(usageEvents).where(eq(usageEvents.orgId, owner.orgId));
    expect(usage.some((u) => u.kind === "automation")).toBe(true);
    expect(state.roi).toBeDefined();
    expect(state.roi!.hoursSaved).toBeGreaterThan(0);

    const steps = await db.select().from(runSteps).where(eq(runSteps.runId, runId));
    expect(steps.length).toBe(10); // discover..improve, no 'done' step row

    const audits = await db.select().from(auditLog).where(eq(auditLog.orgId, owner.orgId));
    expect(audits.length).toBeGreaterThan(10);
    expect(audits.map((a) => a.action)).toContain("agent.activated");

    // encrypted connector config sanity for registry path
    const enc = encrypt(JSON.stringify({}));
    expect(enc.startsWith("v1:")).toBe(true);
  });

  it("rejecting the plan ends the run without deploying", async () => {
    const runId = await startRun(ctx(), briefingId);
    let run = await runUntilPause(ctx(), runId);
    expect(run.status).toBe("awaiting_approval");
    const state = run.state as RunState;
    await decide(db, owner, state.pendingApprovalId!, "reject");
    run = await resumeRun(ctx(), runId);
    expect(run.status).toBe("done");
    const agentsAfter = await db
      .select()
      .from(agents)
      .where(eq(agents.opportunityId, (run.state as RunState).selectedOpportunityId ?? ""));
    expect(agentsAfter.length).toBe(0);
  });

  it("org isolation: runs in another org are not visible", async () => {
    await db
      .insert(organization)
      .values({ id: "org-x", name: "X", slug: "org-x" })
      .onConflictDoNothing();
    const other = actor({ orgId: "org-x", id: "u-x" });
    const [b] = await db
      .insert(briefings)
      .values({ orgId: "org-x", companyName: "X" })
      .returning({ id: briefings.id });
    const runId = await startRun(ctx({ actor: other }), b.id);
    await expect(loadOther(runId)).rejects.toThrow();
    async function loadOther(id: string) {
      const [r] = await db.select().from(briefings).where(eq(briefings.id, id));
      void r;
      await resumeRun(ctx(), id); // owner actor, other org's run
    }
  });
});
