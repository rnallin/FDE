import type { Db } from "@/lib/db/client";
import { auditLog } from "@/lib/db/schema";
import type { Actor } from "./rbac";

export async function audit(
  db: Db,
  actor: Actor,
  action: string,
  target?: string,
  details?: unknown,
): Promise<void> {
  await db.insert(auditLog).values({
    orgId: actor.orgId,
    actorId: actor.id,
    actorType: actor.type,
    action,
    target,
    details: details === undefined ? null : (details as object),
  });
}
