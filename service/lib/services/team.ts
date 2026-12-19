import crypto from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { apiKeys, member, user, invitation } from "@/lib/db/schema";
import { z } from "zod";
import {
  API_SCOPES,
  assertCan,
  type Actor,
  type ApiScope,
  type Role,
} from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import { sha256 } from "@/lib/governance/crypto";

export async function listMembers(actor: Actor) {
  const { db } = await getDb();
  const rows = await db
    .select({ member, user })
    .from(member)
    .innerJoin(user, eq(member.userId, user.id))
    .where(eq(member.organizationId, actor.orgId));
  return rows.map((r) => ({
    id: r.member.id,
    userId: r.user.id,
    name: r.user.name,
    email: r.user.email,
    role: r.member.role,
    createdAt: r.member.createdAt,
  }));
}

export async function updateMemberRole(
  actor: Actor,
  memberId: string,
  role: Role,
) {
  assertCan(actor, "members:manage");
  const { db } = await getDb();
  await db
    .update(member)
    .set({ role })
    .where(and(eq(member.id, memberId), eq(member.organizationId, actor.orgId)));
  await audit(db, actor, "member.role_updated", memberId, { role });
}

export async function listInvitations(actor: Actor) {
  const { db } = await getDb();
  return db
    .select()
    .from(invitation)
    .where(eq(invitation.organizationId, actor.orgId))
    .orderBy(desc(invitation.createdAt));
}

export async function inviteMember(
  actor: Actor,
  args: { email: string; role: Role },
) {
  assertCan(actor, "members:manage");
  const { db } = await getDb();
  const [row] = await db
    .insert(invitation)
    .values({
      id: crypto.randomUUID(),
      organizationId: actor.orgId,
      email: args.email,
      role: args.role,
      status: "pending",
      expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
      inviterId: actor.id,
      createdAt: new Date(),
    })
    .returning();
  await audit(db, actor, "member.invited", row.id, { email: args.email });
  return row;
}

export async function removeMember(actor: Actor, memberId: string) {
  assertCan(actor, "members:manage");
  const { db } = await getDb();
  await db
    .delete(member)
    .where(and(eq(member.id, memberId), eq(member.organizationId, actor.orgId)));
  await audit(db, actor, "member.removed", memberId);
}

// ---- API keys ----

export function generateApiKey(): { token: string; hash: string; prefix: string } {
  const secret = crypto.randomBytes(32).toString("base64url");
  const token = `fwd_${secret}`;
  return { token, hash: sha256(token), prefix: token.slice(0, 12) };
}

export async function listApiKeys(actor: Actor) {
  const { db } = await getDb();
  return db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      prefix: apiKeys.prefix,
      role: apiKeys.role,
      scopes: apiKeys.scopes,
      expiresAt: apiKeys.expiresAt,
      lastUsedAt: apiKeys.lastUsedAt,
      revokedAt: apiKeys.revokedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.orgId, actor.orgId))
    .orderBy(desc(apiKeys.createdAt));
}

const DAY_MS = 86_400_000;
export const API_KEY_MAX_DAYS = 365;

export async function createApiKey(
  actor: Actor,
  args: { name: string; role?: Role; scopes?: ApiScope[]; expiresInDays?: number },
) {
  assertCan(actor, "connectors:manage");
  // least privilege: read-only unless the creator asks for more
  const scopes = z.array(z.enum(API_SCOPES)).min(1).parse(args.scopes ?? ["read"]);
  const days = z
    .number()
    .int()
    .min(1)
    .max(API_KEY_MAX_DAYS)
    .parse(args.expiresInDays ?? 90);
  const { db } = await getDb();
  const { token, hash, prefix } = generateApiKey();
  const [row] = await db
    .insert(apiKeys)
    .values({
      orgId: actor.orgId,
      name: args.name,
      keyHash: hash,
      prefix,
      role: args.role ?? "operator",
      scopes: [...new Set(scopes)],
      expiresAt: new Date(Date.now() + days * DAY_MS),
      createdBy: actor.id,
    })
    .returning();
  await audit(db, actor, "api_key.created", row.id, {
    name: args.name,
    scopes: row.scopes,
    expiresAt: row.expiresAt,
  });
  return { id: row.id, token, prefix, scopes: row.scopes, expiresAt: row.expiresAt };
}

export async function revokeApiKey(actor: Actor, id: string) {
  assertCan(actor, "connectors:manage");
  const { db } = await getDb();
  const [row] = await db
    .select()
    .from(apiKeys)
    .where(
      and(
        eq(apiKeys.id, id),
        eq(apiKeys.orgId, actor.orgId),
        isNull(apiKeys.revokedAt),
      ),
    )
    .limit(1);
  if (!row) throw new Error("chave não encontrada");
  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(eq(apiKeys.id, id));
  await audit(db, actor, "api_key.revoked", id);
}
