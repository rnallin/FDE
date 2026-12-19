import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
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
  reports,
} from "@/lib/db/schema";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";
import { importStateOfWork } from "@/lib/services/benchmarks";
import { startRun, runUntilPause, resumeRun } from "@/lib/harness/runner";
import type { HarnessContext, RunState } from "@/lib/harness/types";
import { decide } from "@/lib/governance/approvals";
import { ForbiddenError } from "@/lib/governance/rbac";
import { processCostBasis } from "@/lib/audit/process";
import { createDemoConnector, demoSnapshot } from "@/lib/connectors/demo";
import { getModel } from "@/lib/agent/model";
import { decrypt, encrypt } from "@/lib/governance/crypto";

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
  // a market benchmark for one AP indicator (synthetic, research JSON contract)
  await importStateOfWork(db, {
    id: "state_of_work_contabilidade_test",
    vertical: "contabilidade-bpo",
    sources: [{ id: "synthetic", license: "test fixture" }],
    benchmarks: [
      { indicatorId: "ap_touchless_rate", year: 2025, p25: 0.35, p50: 0.5, p75: 0.7, n: 40 },
    ],
  });
  process.env.ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;
  delete process.env.AI_GATEWAY_API_KEY;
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
    // AP triage (accounting vertical) ranks first and has labeled data
    expect(agent.automationKey).toBe("ap_invoice_triage");

    const usage = await db.select().from(usageEvents).where(eq(usageEvents.orgId, owner.orgId));
    expect(usage.some((u) => u.kind === "automation")).toBe(true);
    expect(state.roi).toBeDefined();
    expect(state.roi!.hoursSaved).toBeGreaterThan(0);
    expect(state.roi!.automatedPct).toBeCloseTo((30 / 46) * 100); // not everything it received

    const steps = await db.select().from(runSteps).where(eq(runSteps.runId, runId));
    expect(steps.length).toBe(11); // discover..improve, no 'done' step row

    // diagnose: State of Work with ranges, sources and AP indicators from data
    const [report] = await db.select().from(reports).where(eq(reports.orgId, owner.orgId));
    expect(report.id).toBe(state.diagnosis!.reportId);
    const sow = report.content as StateOfWorkContent;
    const t = sow.totalBottleneckCostBrl;
    expect(t.conservative).toBeGreaterThan(0);
    expect(t.conservative).toBeLessThan(t.base);
    expect(t.base).toBeLessThan(t.optimistic);
    expect(sow.hourlyCost.source).toBeTruthy();
    const ap = sow.processes.find((p) => p.key === "ap_invoice_triage")!;
    expect(ap.pack).toBe("contabil");
    const ind = Object.fromEntries(ap.indicators.map((i) => [i.id, i.value]));
    expect(ind.ap_no_po_rate).toBeCloseTo(6 / 46);
    expect(ind.ap_duplicate_rate).toBeCloseTo(4 / 46);
    expect(ind.ap_touchless_rate).toBeCloseTo(30 / 46);
    // loop/exception steps stay out of the R$ and are listed (ROI review F1)
    const q2c = sow.processes.find((p) => p.key === "quote_to_cash")!;
    expect(q2c.unquantifiedLoops.map((l) => l.id).sort((x, y) => Number(x) - Number(y))).toEqual(
      ["4", "6", "10", "11", "12", "14", "18"],
    );
    expect(q2c.addressableMinutesPerItem).toBe(15 + 2 + 0 + 3 + 5 + 0 + 0 + 30 + 10 + 5 + 15);
    expect(sow.narrative.headline).toContain("Custo endereçável bruto");
    expect(["model", "template"]).toContain(sow.narrative.source);
    const touchless = ap.indicators.find((i) => i.id === "ap_touchless_rate")!;
    expect(touchless.benchmark).toMatchObject({ year: 2025, position: "acima_da_mediana" });
    expect(ap.indicators.find((i) => i.id === "ap_no_po_rate")!.benchmark).toBeUndefined();

    const audits = await db.select().from(auditLog).where(eq(auditLog.orgId, owner.orgId));
    expect(audits.length).toBeGreaterThan(10);
    expect(audits.map((a) => a.action)).toContain("agent.activated");

    // encrypted connector config sanity for registry path
    const enc = encrypt(JSON.stringify({}));
    expect(decrypt(enc)).toBe("{}");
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

  it("a driver error reaches the run without SQL, parameters or addresses", async () => {
    const broken = createDemoConnector("demo");
    broken.snapshot = async () => {
      throw new Error("Failed query: select * from clientes where cnpj = $1 params: 11222333000181");
    };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const c = ctx({ connectors: [broken] });
    const run = await runUntilPause(c, await startRun(c, briefingId));
    expect(run.status).toBe("failed");
    const steps = await db.select().from(runSteps).where(eq(runSteps.runId, run.id));
    const trail = await db.select().from(auditLog).where(eq(auditLog.target, run.id));
    expect(steps.at(-1)?.error).toBe("internal error");
    expect(JSON.stringify([steps, trail, run.state, log.mock.calls])).not.toMatch(/Failed query|11222333000181/);
    log.mockRestore();
  });

  it("only a process with a judgement step needs an agent", () => {
    const [proc] = demoSnapshot().processes;
    const step = { id: "1", name: "x", minutes: 5, bucket: "plain_code" as const };
    const bucketOf = (steps: (typeof proc)["steps"]) => processCostBasis({ ...proc, steps }).automatableBucket;
    expect(bucketOf([{ ...proc.steps[0], ...step }])).toBe("plain_code");
    expect(bucketOf([{ ...proc.steps[0], ...step }, { ...proc.steps[0], ...step, id: "2", bucket: "agent" }])).toBe("agent");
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

describe("narrative number check (rule 6)", () => {
  it("accepts numbers computed in code and rejects invented ones", async () => {
    const { unexpectedNumbers, numbersIn } = await import("@/lib/harness/nodes/diagnose");
    expect(numbersIn("R$ 510.000 e 65,2%").map((n) => n.value)).toEqual([510000, 65.2]);
    const allowed = [510000, 65.2];
    expect(unexpectedNumbers(["Custo de R$ 510.000/ano; 65,2% sem toque; 3 processos."], allowed)).toEqual([]);
    expect(unexpectedNumbers(["Economia de R$ 1.200.000 por ano."], allowed)).toEqual(["1.200.000"]);
  });
});
