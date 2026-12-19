import { eq } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import { connectors, orgSettings } from "@/lib/db/schema";
import { loadConnector } from "@/lib/connectors/registry";
import { getModel, type ModelPort } from "@/lib/agent/model";
import { decrypt } from "@/lib/governance/crypto";
import type { Actor } from "@/lib/governance/rbac";
import type { Connector } from "@/lib/connectors/types";
import type { HarnessContext } from "./types";

export async function buildContext(actor: Actor): Promise<HarnessContext> {
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(connectors)
    .where(eq(connectors.orgId, actor.orgId));
  const loaded: Connector[] = [];
  for (const row of rows) {
    if (row.status !== "active") continue;
    loaded.push(await loadConnector(row));
  }
  return {
    db,
    actor,
    model: lazyModel(db, actor.orgId),
    connectors: loaded,
    now: () => new Date(),
    maxSteps: 30,
  };
}

export class ModelKeyError extends Error {
  constructor() {
    super("Não foi possível ler a chave de modelo da organização. Cadastre-a de novo em Modelos.");
    this.name = "ModelKeyError";
  }
}

/**
 * Resolved on the first call: an unreadable model key must not block the steps
 * that need no model, such as closing a rejected run or measuring KPIs.
 */
function lazyModel(db: Db, orgId: string): ModelPort {
  let port: Promise<ModelPort> | undefined;
  const get = () => (port ??= orgModel(db, orgId));
  return {
    name: "org",
    generateObject: async (args) => (await get()).generateObject(args),
    decide: async (args) => (await get()).decide(args),
  };
}

/** The org's model port: its own provider key if set, else the platform route. */
export async function orgModel(db: Db, orgId: string): Promise<ModelPort> {
  const [settings] = await db
    .select()
    .from(orgSettings)
    .where(eq(orgSettings.orgId, orgId))
    .limit(1);
  let apiKey: string | null = null;
  if (settings?.modelKeyEncrypted) {
    try {
      apiKey = decrypt(settings.modelKeyEncrypted);
    } catch {
      // never fall back silently: the org's calls would be billed to the platform
      throw new ModelKeyError();
    }
  }
  return getModel({
    provider: settings?.modelProvider,
    apiKey,
    reason: settings?.modelReason,
    classify: settings?.modelClassify,
  });
}
