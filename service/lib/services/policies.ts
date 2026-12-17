import { and, desc, eq, gte } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import {
  policies,
  agents,
  evalResults,
  opportunities,
  connectors,
  apiKeys,
  auditLog,
} from "@/lib/db/schema";
import { assertCan, type Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import {
  evaluatePolicies,
  ruleSchema,
  type ActionContext,
  type PolicyRule,
} from "@/lib/governance/policy";

async function db(): Promise<Db> {
  return (await getDb()).db;
}

export const DEFAULT_POLICIES: Array<{ name: string; rule: PolicyRule }> = [
  {
    name: "Escrita em sistemas financeiros requer aprovação",
    rule: {
      effect: "require_approval",
      when: {
        toolKind: "write",
        systems: ["ERP", "Financeiro", "NetSuite", "SAP", "TOTVS", "Omie"],
      },
      reason:
        "Escritas em ERP/financeiro sempre passam por um humano, em qualquer nível de autonomia.",
    },
  },
  {
    name: "Negar escrita com PII",
    rule: {
      effect: "deny",
      when: { toolKind: "write", containsPii: true },
      reason: "Argumentos contendo dados pessoais não podem ser escritos por agentes.",
    },
  },
  {
    name: "Nível 3 fora do horário comercial requer aprovação",
    rule: {
      effect: "require_approval",
      when: { outsideBusinessHours: true, autonomyLevels: [3] },
      reason:
        "Agentes autônomos (L3) pedem aprovação fora do horário comercial (seg–sex, 08–18h, São Paulo).",
    },
  },
];

export async function seedDefaultPolicies(
  d: Db,
  orgId: string,
  createdBy: string,
) {
  for (const p of DEFAULT_POLICIES) {
    await d.insert(policies).values({
      orgId,
      name: p.name,
      enabled: true,
      rule: p.rule,
      createdBy,
    });
  }
}

export async function listPolicies(actor: Actor) {
  const d = await db();
  let rows = await d
    .select()
    .from(policies)
    .where(eq(policies.orgId, actor.orgId))
    .orderBy(desc(policies.createdAt));
  if (rows.length === 0) {
    // New orgs (signup) start with the 3 default guardrails.
    await seedDefaultPolicies(d, actor.orgId, actor.id);
    rows = await d
      .select()
      .from(policies)
      .where(eq(policies.orgId, actor.orgId))
      .orderBy(desc(policies.createdAt));
  }
  return rows;
}

export async function createPolicy(
  actor: Actor,
  input: { name: string; rule: unknown },
) {
  assertCan(actor, "policies:manage");
  const rule = ruleSchema.parse(input.rule);
  const d = await db();
  const [row] = await d
    .insert(policies)
    .values({ orgId: actor.orgId, name: input.name, rule, createdBy: actor.id })
    .returning();
  await audit(d, actor, "policy.created", row.id, { name: input.name });
  return row;
}

export async function updatePolicy(
  actor: Actor,
  id: string,
  patch: { name?: string; enabled?: boolean; rule?: unknown },
) {
  assertCan(actor, "policies:manage");
  const d = await db();
  const [row] = await d
    .select()
    .from(policies)
    .where(and(eq(policies.id, id), eq(policies.orgId, actor.orgId)))
    .limit(1);
  if (!row) throw new Error("política não encontrada");
  const rule = patch.rule !== undefined ? ruleSchema.parse(patch.rule) : row.rule;
  const [updated] = await d
    .update(policies)
    .set({
      name: patch.name ?? row.name,
      enabled: patch.enabled ?? row.enabled,
      rule,
    })
    .where(eq(policies.id, id))
    .returning();
  await audit(d, actor, "policy.updated", id, patch as object);
  return updated;
}

export async function deletePolicy(actor: Actor, id: string) {
  assertCan(actor, "policies:manage");
  const d = await db();
  await d
    .delete(policies)
    .where(and(eq(policies.id, id), eq(policies.orgId, actor.orgId)));
  await audit(d, actor, "policy.deleted", id);
}

export async function simulatePolicy(
  actor: Actor,
  action: Omit<ActionContext, "autonomyLevel" | "now"> & {
    autonomyLevel?: number;
  },
) {
  const d = await db();
  const rows = await listPolicies(actor);
  void d;
  return evaluatePolicies(rows, {
    ...action,
    autonomyLevel: action.autonomyLevel ?? 2,
    now: new Date(),
  });
}

export async function setAutonomyLevel(
  actor: Actor,
  agentId: string,
  level: 1 | 2 | 3,
  allowedActions?: string[],
) {
  assertCan(actor, "approvals:decide");
  const d = await db();
  const [agent] = await d
    .select()
    .from(agents)
    .where(and(eq(agents.id, agentId), eq(agents.orgId, actor.orgId)))
    .limit(1);
  if (!agent) throw new Error("agente não encontrado");
  if (level === 3) {
    const [opp] = agent.opportunityId
      ? await d
          .select({ risk: opportunities.risk })
          .from(opportunities)
          .where(eq(opportunities.id, agent.opportunityId))
          .limit(1)
      : [null];
    const [latestEval] = await d
      .select({ passAtK: evalResults.passAtK })
      .from(evalResults)
      .where(eq(evalResults.orgId, actor.orgId))
      .orderBy(desc(evalResults.createdAt))
      .limit(1);
    const passAtK = Number(latestEval?.passAtK ?? 0);
    if (passAtK < 0.95) {
      throw new Error(
        `Nível 3 requer eval pass^k ≥ 0.95 (atual: ${passAtK.toFixed(2)}).`,
      );
    }
    if (opp?.risk === "high") {
      throw new Error(
        "Nível 3 não é permitido para oportunidades de risco alto.",
      );
    }
  }
  await d
    .update(agents)
    .set({
      autonomyLevel: level,
      allowedActions: allowedActions ?? agent.allowedActions,
    })
    .where(eq(agents.id, agentId));
  await audit(d, actor, "agent.autonomy_changed", agentId, {
    rationale: `Nível de autonomia alterado para L${level}${allowedActions ? ` com ${allowedActions.length} ações pré-aprovadas` : ""}.`,
    level,
    allowedActions,
  });
  return { ...agent, autonomyLevel: level };
}

export async function getAiInventory(actor: Actor) {
  const d = await db();
  const conns = await d
    .select()
    .from(connectors)
    .where(eq(connectors.orgId, actor.orgId));
  const agentRows = await d
    .select()
    .from(agents)
    .where(eq(agents.orgId, actor.orgId));
  const keys = await d
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      prefix: apiKeys.prefix,
      role: apiKeys.role,
      lastUsedAt: apiKeys.lastUsedAt,
      revokedAt: apiKeys.revokedAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.orgId, actor.orgId));
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const events = await d
    .select({ action: auditLog.action })
    .from(auditLog)
    .where(and(eq(auditLog.orgId, actor.orgId), gte(auditLog.createdAt, since)));
  const securityEvents = {
    injections: events.filter((e) => e.action === "security.injection_detected")
      .length,
    policyDenies: events.filter((e) => e.action === "policy.blocked").length,
  };
  // expand connector tools lazily (read-only inventory)
  const { loadConnector } = await import("@/lib/connectors/registry");
  const connTools: Array<{
    connector: string;
    type: string;
    mode: string;
    status: string;
    tools: Array<{ name: string; kind: string }>;
  }> = [];
  for (const c of conns) {
    let tools: Array<{ name: string; kind: string }> = [];
    try {
      if (c.status === "active") {
        const inst = await loadConnector(c);
        tools = (await inst.listTools()).map((t) => ({
          name: t.name,
          kind: t.kind,
        }));
      }
    } catch {
      tools = [];
    }
    connTools.push({
      connector: c.name,
      type: c.type,
      mode: c.mode,
      status: c.status,
      tools,
    });
  }
  return {
    connectors: connTools,
    agents: agentRows.map((a) => ({
      id: a.id,
      automationKey: a.automationKey,
      status: a.status,
      autonomyLevel: a.autonomyLevel,
      allowedActions: a.allowedActions,
    })),
    apiKeys: keys,
    securityEvents,
  };
}
