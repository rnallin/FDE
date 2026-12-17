import { and, eq } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import { budgets, orgSettings } from "@/lib/db/schema";
import { assertCan, type Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import { encrypt } from "@/lib/governance/crypto";

async function db(): Promise<Db> {
  return (await getDb()).db;
}

export async function listBudgets(actor: Actor) {
  const d = await db();
  return d.select().from(budgets).where(eq(budgets.orgId, actor.orgId));
}

export async function upsertBudget(
  actor: Actor,
  input: { department: string; monthlyLimitUsd: number; alertPct?: number },
) {
  assertCan(actor, "members:manage");
  const d = await db();
  const [row] = await d
    .insert(budgets)
    .values({
      orgId: actor.orgId,
      department: input.department,
      monthlyLimitUsd: String(input.monthlyLimitUsd),
      alertPct: input.alertPct ?? 80,
    })
    .onConflictDoUpdate({
      target: [budgets.orgId, budgets.department],
      set: {
        monthlyLimitUsd: String(input.monthlyLimitUsd),
        alertPct: input.alertPct ?? 80,
      },
    })
    .returning();
  await audit(d, actor, "budget.updated", input.department, {
    monthlyLimitUsd: input.monthlyLimitUsd,
    alertPct: input.alertPct ?? 80,
  });
  return row;
}

export async function deleteBudget(actor: Actor, id: string) {
  assertCan(actor, "members:manage");
  const d = await db();
  await d
    .delete(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.orgId, actor.orgId)));
  await audit(d, actor, "budget.deleted", id);
}

export async function getModelSettings(actor: Actor) {
  const d = await db();
  const [row] = await d
    .select()
    .from(orgSettings)
    .where(eq(orgSettings.orgId, actor.orgId))
    .limit(1);
  if (!row) return null;
  let keySuffix: string | null = null;
  if (row.modelKeyEncrypted) {
    try {
      const { decrypt } = await import("@/lib/governance/crypto");
      const plain = decrypt(row.modelKeyEncrypted);
      keySuffix = plain.slice(-4);
    } catch {
      keySuffix = null;
    }
  }
  return {
    modelProvider: row.modelProvider,
    hasKey: Boolean(row.modelKeyEncrypted),
    keySuffix,
    modelReason: row.modelReason,
    modelClassify: row.modelClassify,
    hourlyCostBrl: row.hourlyCostBrl ? Number(row.hourlyCostBrl) : null,
  };
}

export async function updateModelSettings(
  actor: Actor,
  input: {
    modelProvider?: "anthropic" | "openai" | null;
    modelKey?: string | null;
    modelReason?: string | null;
    modelClassify?: string | null;
    hourlyCostBrl?: number | null;
  },
) {
  assertCan(actor, "members:manage");
  const d = await db();
  const encrypted = input.modelKey ? encrypt(input.modelKey) : null;
  const [row] = await d
    .insert(orgSettings)
    .values({
      orgId: actor.orgId,
      modelProvider: input.modelProvider ?? null,
      modelKeyEncrypted: encrypted,
      modelReason: input.modelReason ?? null,
      modelClassify: input.modelClassify ?? null,
      hourlyCostBrl:
        input.hourlyCostBrl != null ? String(input.hourlyCostBrl) : null,
    })
    .onConflictDoUpdate({
      target: orgSettings.orgId,
      set: {
        modelProvider: input.modelProvider ?? null,
        ...(encrypted ? { modelKeyEncrypted: encrypted } : {}),
        modelReason: input.modelReason ?? null,
        modelClassify: input.modelClassify ?? null,
        hourlyCostBrl:
          input.hourlyCostBrl != null ? String(input.hourlyCostBrl) : null,
      },
    })
    .returning();
  await audit(d, actor, "settings.model_updated", actor.orgId, {
    rationale: `Modelo da organização atualizado: provider=${input.modelProvider ?? "padrão"}${input.modelKey ? " (nova chave definida)" : ""}.`,
    provider: input.modelProvider,
    keySet: Boolean(encrypted),
  });
  return row;
}
