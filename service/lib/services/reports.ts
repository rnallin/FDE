import { and, desc, eq } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import { reports } from "@/lib/db/schema";
import { assertCan, scoped, type Actor } from "@/lib/governance/rbac";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";

/** The org's latest State of Work (or a given version). Null before the first diagnose. */
export async function getStateOfWork(
  actor: Actor,
  opts: { version?: number; db?: Db } = {},
): Promise<{ id: string; version: number; runId: string | null; createdAt: Date; content: StateOfWorkContent } | null> {
  assertCan(actor, "read");
  const db = opts.db ?? (await getDb()).db;
  const conditions = [eq(reports.orgId, actor.orgId), eq(reports.kind, "state_of_work")];
  if (opts.version !== undefined) conditions.push(eq(reports.version, opts.version));
  const [row] = await db
    .select()
    .from(reports)
    .where(and(...conditions))
    .orderBy(desc(reports.version))
    .limit(1);
  if (!row) return null;
  scoped(actor, row.orgId);
  return {
    id: row.id,
    version: row.version,
    runId: row.runId,
    createdAt: row.createdAt,
    content: row.content as StateOfWorkContent,
  };
}
