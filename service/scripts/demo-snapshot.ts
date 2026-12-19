import "dotenv/config";
import fs from "node:fs";
import { and, eq } from "drizzle-orm";
import { createDb } from "../lib/db/client";
import {
  organization,
  briefings,
  opportunities,
  graphNodes,
  graphEdges,
  evalResults,
  usageEvents,
  runSteps,
  orgLearnings,
  reports,
} from "../lib/db/schema";
import { startRun, runUntilPause, resumeRun } from "../lib/harness/runner";
import { decide } from "../lib/governance/approvals";
import { createDemoConnector } from "../lib/connectors/demo";
import { getModel } from "../lib/agent/model";
import type { HarnessContext, RunState } from "../lib/harness/types";
import type { Actor } from "../lib/governance/rbac";

process.env.ENCRYPTION_KEY ||= Buffer.alloc(32, 7).toString("base64");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;

const ORG = "demo-org";

async function main() {
  const handle = await createDb("pglite:memory", { migrate: true });
  const db = handle.db;
  await db.insert(organization).values({
    id: ORG,
    name: "Acme Distribuidora",
    slug: "acme-demo",
  });
  const actor: Actor = { id: "demo", type: "user", orgId: ORG, role: "owner" };
  const [b] = await db
    .insert(briefings)
    .values({
      orgId: ORG,
      companyName: "Acme Distribuidora",
      industry: "Distribuição",
      headcount: 120,
      pains: "propostas lentas, triagem manual, pedidos urgentes perdidos",
    })
    .returning({ id: briefings.id });
  const ctx = (): HarnessContext => ({
    db,
    actor,
    model: getModel(),
    connectors: [createDemoConnector("demo")],
    now: () => new Date(),
    maxSteps: 50,
  });

  const runId = await startRun(ctx(), b.id);
  let run = await runUntilPause(ctx(), runId);
  for (let i = 0; i < 3 && run.status === "awaiting_approval"; i++) {
    const approvalId = (run.state as RunState).pendingApprovalId!;
    await decide(db, actor, approvalId, "approve");
    run = await resumeRun(ctx(), runId);
  }
  const state = run.state as RunState;

  const out = {
    generatedAt: new Date().toISOString(),
    runStatus: run.status,
    briefing: {
      companyName: "Acme Distribuidora",
      industry: "Distribuição",
      headcount: 120,
    },
    discovery: state.discovery ?? null,
    graphStats: state.graphStats ?? {},
    graph: {
      nodes: await db.select().from(graphNodes).where(eq(graphNodes.orgId, ORG)),
      edges: await db.select().from(graphEdges).where(eq(graphEdges.orgId, ORG)),
    },
    opportunities: await db
      .select()
      .from(opportunities)
      .where(eq(opportunities.orgId, ORG)),
    evalResult:
      (
        await db.select().from(evalResults).where(eq(evalResults.orgId, ORG))
      )[0] ?? null,
    roi: state.roi ?? null,
    usageEvents: await db
      .select()
      .from(usageEvents)
      .where(eq(usageEvents.orgId, ORG)),
    steps: (await db.select().from(runSteps).where(eq(runSteps.runId, runId))).map(
      (s) => ({
        node: s.node,
        status: s.status,
        summary: (s.output as { summary?: string } | null)?.summary ?? null,
        ms:
          s.finishedAt && s.startedAt
            ? s.finishedAt.getTime() - s.startedAt.getTime()
            : null,
      }),
    ),
    stateOfWork:
      (
        await db
          .select({ content: reports.content })
          .from(reports)
          .where(and(eq(reports.orgId, ORG), eq(reports.kind, "state_of_work")))
      )[0]?.content ?? null,
    learnings: await db
      .select()
      .from(orgLearnings)
      .where(eq(orgLearnings.orgId, ORG)),
  };
  fs.mkdirSync("public", { recursive: true });
  fs.writeFileSync("public/demo-audit.json", JSON.stringify(out, null, 2));
  console.log("demo snapshot:", run.status, "→", "public/demo-audit.json");
  await handle.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
