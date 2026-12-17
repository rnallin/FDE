import { and, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { approvals, runs } from "@/lib/db/schema";
import { expireStale } from "@/lib/governance/approvals";
import { resumeRun } from "@/lib/harness/runner";
import { getModel } from "@/lib/agent/model";
import type { Actor } from "@/lib/governance/rbac";

export async function GET(req: Request) {
  const authz = req.headers.get("authorization") ?? "";
  if (!process.env.CRON_SECRET || authz !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { db } = await getDb();
  const now = new Date();
  // every org with pending approvals
  const pending = await db
    .select({ orgId: approvals.orgId })
    .from(approvals)
    .where(eq(approvals.status, "pending"))
    .groupBy(approvals.orgId);
  let expiredTotal = 0;
  const resumed: string[] = [];
  for (const { orgId } of pending) {
    const system: Actor = { id: "cron", type: "system", orgId, role: "owner" };
    expiredTotal += await expireStale(db, system, now);
    // resume runs whose approvals just expired (harness sends them to improve)
    const awaiting = await db
      .select({ id: runs.id })
      .from(runs)
      .where(and(eq(runs.orgId, orgId), eq(runs.status, "awaiting_approval")));
    for (const r of awaiting) {
      const run = await resumeRun(
        { db, actor: system, model: getModel(), connectors: [], now: () => new Date(), maxSteps: 30 },
        r.id,
      );
      if (run.status !== "awaiting_approval") resumed.push(r.id);
    }
  }
  return Response.json({ expired: expiredTotal, resumed });
}
