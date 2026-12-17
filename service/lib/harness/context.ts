import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { connectors, orgSettings } from "@/lib/db/schema";
import { loadConnector } from "@/lib/connectors/registry";
import { getModel } from "@/lib/agent/model";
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
  const [settings] = await db
    .select()
    .from(orgSettings)
    .where(eq(orgSettings.orgId, actor.orgId))
    .limit(1);
  let apiKey: string | null = null;
  if (settings?.modelKeyEncrypted) {
    try {
      apiKey = decrypt(settings.modelKeyEncrypted);
    } catch {
      apiKey = null;
    }
  }
  return {
    db,
    actor,
    model: getModel({
      provider: settings?.modelProvider,
      apiKey,
      reason: settings?.modelReason,
      classify: settings?.modelClassify,
    }),
    connectors: loaded,
    now: () => new Date(),
    maxSteps: 30,
  };
}
