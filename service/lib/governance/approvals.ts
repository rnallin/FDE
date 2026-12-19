import { and, eq, lt } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { approvals } from "@/lib/db/schema";
import { assertCan, assertHuman, scoped, type Actor } from "./rbac";
import { audit } from "./audit";

export type Approval = typeof approvals.$inferSelect;
export type Decision = "approve" | "reject";

const DAY_MS = 24 * 60 * 60 * 1000;

export async function requestApproval(
  db: Db,
  actor: Actor,
  args: {
    subjectType: "plan" | "action";
    subjectId: string;
    summary: string;
    payload?: unknown;
    runId?: string;
    ttlMs?: number;
    now?: Date;
  },
): Promise<Approval> {
  const now = args.now ?? new Date();
  const [row] = await db
    .insert(approvals)
    .values({
      orgId: actor.orgId,
      runId: args.runId ?? null,
      subjectType: args.subjectType,
      subjectId: args.subjectId,
      summary: args.summary,
      payload: args.payload === undefined ? null : (args.payload as object),
      status: "pending",
      requestedBy: actor.id,
      requestedAt: now,
      expiresAt: new Date(now.getTime() + (args.ttlMs ?? DAY_MS)),
    })
    .returning();
  await audit(db, actor, "approval.requested", row.id, {
    subjectType: args.subjectType,
    subjectId: args.subjectId,
  });
  return row;
}

async function getForActor(db: Db, actor: Actor, id: string): Promise<Approval> {
  const [row] = await db
    .select()
    .from(approvals)
    .where(eq(approvals.id, id))
    .limit(1);
  if (!row) throw new Error(`approval ${id} not found`);
  scoped(actor, row.orgId);
  return row;
}

export async function decide(
  db: Db,
  actor: Actor,
  id: string,
  decision: Decision,
  now: Date = new Date(),
): Promise<Approval> {
  // before any read: an agent or API key learns nothing, not even if the id exists
  assertHuman(actor);
  assertCan(actor, "approvals:decide");
  const row = await getForActor(db, actor, id);
  if (row.status !== "pending") return row;

  if (row.expiresAt.getTime() < now.getTime()) {
    const [expired] = await db
      .update(approvals)
      .set({ status: "expired" })
      .where(and(eq(approvals.id, id), eq(approvals.status, "pending")))
      .returning();
    await audit(db, actor, "approval.expired", id);
    return expired ?? { ...row, status: "expired" };
  }

  const status = decision === "approve" ? "approved" : "rejected";
  const [updated] = await db
    .update(approvals)
    .set({ status, decidedBy: actor.id, decidedAt: now })
    .where(and(eq(approvals.id, id), eq(approvals.status, "pending")))
    .returning();
  const result = updated ?? (await getForActor(db, actor, id));
  await audit(db, actor, `approval.${status}`, id, { decision });
  return result;
}

export async function expireStale(
  db: Db,
  actor: Actor,
  now: Date = new Date(),
): Promise<number> {
  const stale = await db
    .update(approvals)
    .set({ status: "expired" })
    .where(
      and(
        eq(approvals.orgId, actor.orgId),
        eq(approvals.status, "pending"),
        lt(approvals.expiresAt, now),
      ),
    )
    .returning({ id: approvals.id });
  for (const row of stale) {
    await audit(db, actor, "approval.expired", row.id);
  }
  return stale.length;
}
