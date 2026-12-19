import { and, asc, eq, inArray, isNull, lt, or } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { alerts } from "@/lib/db/schema";

export type Alert = typeof alerts.$inferSelect;

export interface NewAlert {
  kind: Alert["kind"];
  severity: Alert["severity"];
  title: string;
  message: string;
  /** Same problem, same key: raised once per org. */
  dedupeKey: string;
}

/**
 * Records an alert once. Titles and messages are written by our code from
 * computed values: never put raw errors or customer text in them (they may be
 * sent to Slack).
 */
export async function raiseAlert(db: Db, orgId: string, a: NewAlert): Promise<boolean> {
  const rows = await db
    .insert(alerts)
    .values({ orgId, ...a })
    .onConflictDoNothing({ target: [alerts.orgId, alerts.dedupeKey] })
    .returning({ id: alerts.id });
  return rows.length > 0;
}

// Only Slack's own incoming-webhook host and path shape: a free-form URL here
// would let a tenant make our server call internal addresses (SSRF).
const SLACK_WEBHOOK = /^https:\/\/hooks\.slack\.com\/services\/[A-Z0-9]+\/[A-Z0-9]+\/[A-Za-z0-9]+$/;

export function isSlackWebhook(url: string): boolean {
  return SLACK_WEBHOOK.test(url);
}

const escapeSlack = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Longer than any send takes, so an abandoned claim is picked up again. */
const CLAIM_MS = 5 * 60_000;

/** Sends the org's open, not yet notified alerts in one Slack message. */
export async function sendPendingAlerts(
  db: Db,
  orgId: string,
  webhookUrl: string,
  opts: { fetch?: typeof fetch; now?: Date; appUrl?: string } = {},
): Promise<number> {
  if (!isSlackWebhook(webhookUrl)) throw new Error("invalid Slack webhook");
  // Claimed before sending: the cron and Inngest may run at the same time, and
  // the row locks give each alert to one of them only. The claim expires, so an
  // alert is not lost when the process dies before the send.
  const now = opts.now ?? new Date();
  const open = and(
    eq(alerts.orgId, orgId),
    eq(alerts.status, "open"),
    isNull(alerts.notifiedAt),
    or(isNull(alerts.claimedAt), lt(alerts.claimedAt, new Date(now.getTime() - CLAIM_MS))),
  );
  const next = db
    .select({ id: alerts.id })
    .from(alerts)
    .where(open)
    .orderBy(asc(alerts.createdAt))
    .limit(20);
  const pending = await db
    .update(alerts)
    .set({ claimedAt: now })
    .where(and(open, inArray(alerts.id, next)))
    .returning();
  if (pending.length === 0) return 0;
  pending.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  const mine = and(eq(alerts.orgId, orgId), inArray(alerts.id, pending.map((a) => a.id)));
  const base = opts.appUrl ?? process.env.BETTER_AUTH_URL;
  const lines = pending.map(
    (a) =>
      `${a.severity === "critical" ? ":red_circle:" : ":warning:"} *${escapeSlack(a.title)}*\n${escapeSlack(a.message)}`,
  );
  if (base) lines.push(`<${base}/app/monitoring|Abrir no Forward>`);
  try {
    const res = await (opts.fetch ?? fetch)(webhookUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text: lines.join("\n\n") }),
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Slack answered ${res.status}`);
  } catch (e) {
    // give the alerts back: a failed send is retried on the next tick
    await db.update(alerts).set({ claimedAt: null }).where(mine);
    throw e;
  }
  await db.update(alerts).set({ notifiedAt: now }).where(mine);
  return pending.length;
}
