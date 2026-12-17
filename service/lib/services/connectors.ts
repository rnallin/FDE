import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { connectors } from "@/lib/db/schema";
import { encrypt } from "@/lib/governance/crypto";
import { assertCan, type Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import { loadConnector } from "@/lib/connectors/registry";

export type ConnectorType = "demo" | "csv" | "postgres" | "openapi" | "mcp";

export async function listConnectors(actor: Actor) {
  const { db } = await getDb();
  return db
    .select()
    .from(connectors)
    .where(eq(connectors.orgId, actor.orgId))
    .orderBy(desc(connectors.createdAt));
}

export async function createConnector(
  actor: Actor,
  args: { type: ConnectorType; name: string; config?: unknown; mode?: "read" | "write" },
) {
  assertCan(actor, "connectors:manage");
  const { db } = await getDb();
  const [row] = await db
    .insert(connectors)
    .values({
      orgId: actor.orgId,
      type: args.type,
      name: args.name,
      configEncrypted: encrypt(JSON.stringify(args.config ?? {})),
      mode: args.mode ?? "read",
    })
    .returning();
  await audit(db, actor, "connector.created", row.id, { type: args.type });
  return { ...row, configEncrypted: undefined };
}

export async function deleteConnector(actor: Actor, id: string) {
  assertCan(actor, "connectors:manage");
  const { db } = await getDb();
  const [row] = await db
    .select()
    .from(connectors)
    .where(and(eq(connectors.id, id), eq(connectors.orgId, actor.orgId)))
    .limit(1);
  if (!row) throw new Error("conector não encontrado");
  await db.delete(connectors).where(eq(connectors.id, id));
  await audit(db, actor, "connector.deleted", id, { type: row.type });
}

export async function testConnector(actor: Actor, id: string) {
  const { db } = await getDb();
  const [row] = await db
    .select()
    .from(connectors)
    .where(and(eq(connectors.id, id), eq(connectors.orgId, actor.orgId)))
    .limit(1);
  if (!row) throw new Error("conector não encontrado");
  const connector = await loadConnector(row);
  const snap = await connector.snapshot();
  const tools = await connector.listTools();
  return {
    systems: snap.systems.length,
    processes: snap.processes.length,
    datasets: snap.datasets.length,
    roles: snap.roles.length,
    tools: tools.length,
  };
}
