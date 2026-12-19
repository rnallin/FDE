import { and, eq, isNotNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { connectors, monitors, orgSettings } from "@/lib/db/schema";
import { audit } from "./audit";
import { decrypt, encrypt, isOutdated } from "./crypto";

export interface RotationReport {
  checked: number;
  outdated: number;
  updated: number;
  /** Labels only, never values. These rows need an older key to be readable. */
  unreadable: string[];
}

interface Row {
  orgId: string;
  label: string;
  payload: string;
  /** The rows it changed: none when someone edited the value meanwhile. */
  save(next: string): Promise<unknown[]>;
}

/**
 * Operator task: rewrites every stored credential with the active key and
 * algorithm. Without `apply` it only reports. Safe to run again at any time.
 */
export async function reencryptAll(db: Db, opts: { apply: boolean }): Promise<RotationReport> {
  const rows: Row[] = [];
  for (const r of await db.select().from(connectors)) {
    rows.push({
      orgId: r.orgId,
      label: `connector:${r.id}`,
      payload: r.configEncrypted,
      // the old value in the filter keeps an edit made meanwhile
      save: (next) =>
        db
          .update(connectors)
          .set({ configEncrypted: next })
          .where(and(eq(connectors.id, r.id), eq(connectors.configEncrypted, r.configEncrypted)))
          .returning({ orgId: connectors.orgId }),
    });
  }
  for (const r of await db.select().from(orgSettings).where(isNotNull(orgSettings.modelKeyEncrypted))) {
    const payload = r.modelKeyEncrypted!;
    rows.push({
      orgId: r.orgId,
      label: `model-key:${r.orgId}`,
      payload,
      save: (next) =>
        db
          .update(orgSettings)
          .set({ modelKeyEncrypted: next })
          .where(and(eq(orgSettings.orgId, r.orgId), eq(orgSettings.modelKeyEncrypted, payload)))
          .returning({ orgId: orgSettings.orgId }),
    });
  }
  for (const r of await db.select().from(monitors).where(isNotNull(monitors.slackWebhookEncrypted))) {
    const payload = r.slackWebhookEncrypted!;
    rows.push({
      orgId: r.orgId,
      label: `slack-webhook:${r.orgId}`,
      payload,
      save: (next) =>
        db
          .update(monitors)
          .set({ slackWebhookEncrypted: next })
          .where(and(eq(monitors.orgId, r.orgId), eq(monitors.slackWebhookEncrypted, payload)))
          .returning({ orgId: monitors.orgId }),
    });
  }

  const report: RotationReport = { checked: rows.length, outdated: 0, updated: 0, unreadable: [] };
  for (const row of rows) {
    if (!isOutdated(row.payload)) continue;
    report.outdated++;
    let plain: string;
    try {
      plain = decrypt(row.payload);
    } catch {
      report.unreadable.push(row.label);
      continue;
    }
    if (!opts.apply) continue;
    if ((await row.save(encrypt(plain))).length === 0) continue;
    await audit(
      db,
      { id: "system:crypto-rotate", type: "system", orgId: row.orgId, role: "owner" },
      "credential.reencrypted",
      row.label,
    );
    report.updated++;
  }
  return report;
}
