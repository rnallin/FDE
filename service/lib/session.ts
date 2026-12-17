import crypto from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { getDb } from "./db/client";
import { getAuth } from "./auth";
import { member, apiKeys } from "./db/schema";
import type { Actor, Role } from "./governance/rbac";

export class UnauthorizedError extends Error {
  constructor(message = "unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

async function actorFromSession(): Promise<Actor | null> {
  const auth = await getAuth();
  const hdrs = await headers();
  const sess = await auth.api.getSession({ headers: hdrs });
  if (!sess?.user) return null;
  const { db } = await getDb();
  let orgId =
    (sess.session as { activeOrganizationId?: string }).activeOrganizationId ??
    null;
  let membership;
  if (orgId) {
    [membership] = await db
      .select()
      .from(member)
      .where(and(eq(member.organizationId, orgId), eq(member.userId, sess.user.id)))
      .limit(1);
  }
  if (!membership) {
    [membership] = await db
      .select()
      .from(member)
      .where(eq(member.userId, sess.user.id))
      .limit(1);
    orgId = membership?.organizationId ?? null;
  }
  if (!membership || !orgId) return null;
  return {
    id: sess.user.id,
    type: "user",
    orgId,
    role: (membership.role as Role) ?? "viewer",
  };
}

export async function getActor(): Promise<Actor> {
  const actor = await actorFromSession();
  if (!actor) redirect("/login");
  return actor;
}

export async function requireActor(): Promise<Actor> {
  const actor = await actorFromSession();
  if (!actor) throw new UnauthorizedError();
  return actor;
}

export async function getApiActor(req: Request): Promise<Actor | null> {
  const authz = req.headers.get("authorization") ?? "";
  const token = authz.startsWith("Bearer ") ? authz.slice(7) : "";
  if (!token.startsWith("fwd_")) return null;
  const hash = crypto.createHash("sha256").update(token).digest("hex");
  const { db } = await getDb();
  const [key] = await db
    .select()
    .from(apiKeys)
    .where(and(eq(apiKeys.keyHash, hash), isNull(apiKeys.revokedAt)))
    .limit(1);
  if (!key) return null;
  await db
    .update(apiKeys)
    .set({ lastUsedAt: new Date() })
    .where(eq(apiKeys.id, key.id));
  return {
    id: `apikey:${key.id}`,
    type: "api_key",
    orgId: key.orgId,
    role: (key.role as Role) ?? "operator",
  };
}

export function sha256(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}
