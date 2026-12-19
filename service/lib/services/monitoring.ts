import { and, desc, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db } from "@/lib/db/client";
import { alerts, kpiSnapshots, monitors } from "@/lib/db/schema";
import { audit } from "@/lib/governance/audit";
import { encrypt } from "@/lib/governance/crypto";
import { assertCan, type Actor } from "@/lib/governance/rbac";
import { AUDIT_PACKS } from "@/lib/packs";
import { automations } from "@/lib/automations";
import { isSlackWebhook } from "@/lib/monitoring/alerts";
import { nextReaudit } from "@/lib/monitoring/jobs";

async function database(): Promise<Db> {
  return (await getDb()).db;
}

export const monitorInput = z.object({
  enabled: z.boolean(),
  reauditEvery: z.enum(["never", "weekly", "monthly", "quarterly"]),
  /** Empty string removes it; undefined keeps the stored one. */
  slackWebhookUrl: z
    .string()
    .trim()
    .refine((u) => u === "" || isSlackWebhook(u), {
      message: "Use uma URL de Incoming Webhook do Slack (https://hooks.slack.com/services/…)",
    })
    .optional(),
});
export type MonitorInput = z.infer<typeof monitorInput>;

/** The org's monitor settings. The webhook is a secret: only its presence is returned. */
export async function getMonitor(actor: Actor) {
  assertCan(actor, "read");
  const db = await database();
  const [row] = await db.select().from(monitors).where(eq(monitors.orgId, actor.orgId));
  if (!row) return null;
  const { slackWebhookEncrypted, ...rest } = row;
  return { ...rest, hasSlack: slackWebhookEncrypted !== null };
}

export async function saveMonitor(actor: Actor, raw: MonitorInput, now: Date = new Date()) {
  assertCan(actor, "policies:manage");
  const input = monitorInput.parse(raw);
  const db = await database();
  const [current] = await db.select().from(monitors).where(eq(monitors.orgId, actor.orgId));
  const webhook =
    input.slackWebhookUrl === undefined
      ? {}
      : { slackWebhookEncrypted: input.slackWebhookUrl ? encrypt(input.slackWebhookUrl) : null };
  const values = {
    enabled: input.enabled,
    reauditEvery: input.reauditEvery,
    // saving other fields must not push the next re-audit further away
    nextReauditAt:
      current?.reauditEvery === input.reauditEvery
        ? current.nextReauditAt
        : nextReaudit(input.reauditEvery, now),
    updatedAt: now,
    ...webhook,
  };
  await db
    .insert(monitors)
    .values({ orgId: actor.orgId, createdBy: actor.id, nextCheckAt: now, ...values })
    .onConflictDoUpdate({ target: monitors.orgId, set: values });
  await audit(db, actor, "monitor.updated", actor.orgId, {
    enabled: input.enabled,
    reauditEvery: input.reauditEvery,
    slackChanged: input.slackWebhookUrl !== undefined,
  });
  return getMonitor(actor);
}

export async function listAlerts(actor: Actor, status?: "open" | "acknowledged") {
  assertCan(actor, "read");
  const db = await database();
  const own = eq(alerts.orgId, actor.orgId);
  return db
    .select({
      id: alerts.id,
      kind: alerts.kind,
      severity: alerts.severity,
      title: alerts.title,
      message: alerts.message,
      status: alerts.status,
      createdAt: alerts.createdAt,
      acknowledgedAt: alerts.acknowledgedAt,
    })
    .from(alerts)
    .where(status ? and(own, eq(alerts.status, status)) : own)
    .orderBy(desc(alerts.createdAt))
    .limit(50);
}

export async function acknowledgeAlert(actor: Actor, id: string): Promise<void> {
  assertCan(actor, "opportunities:update");
  const db = await database();
  const rows = await db
    .update(alerts)
    .set({ status: "acknowledged", acknowledgedBy: actor.id, acknowledgedAt: new Date() })
    .where(and(eq(alerts.id, id), eq(alerts.orgId, actor.orgId)))
    .returning({ id: alerts.id });
  if (rows.length === 0) throw new Error("alerta não encontrado");
  await audit(db, actor, "alert.acknowledged", id);
}

const KPI_DEF = new Map(AUDIT_PACKS.flatMap((p) => p.indicators).map((i) => [i.id, i]));

function kpiLabel(kpi: string): string {
  const key = kpi.startsWith("pass_rate:") ? kpi.slice("pass_rate:".length) : null;
  if (key) return `Acerto do agente: ${automations[key]?.name ?? key}`;
  return KPI_DEF.get(kpi)?.name ?? kpi;
}

/** Each KPI's series over the last 90 days, oldest first, with its last reading. */
export async function kpiHistory(actor: Actor, now: Date = new Date()) {
  assertCan(actor, "read");
  const db = await database();
  const since = new Date(now.getTime() - 90 * 86_400_000).toISOString().slice(0, 10);
  const rows = await db
    .select()
    .from(kpiSnapshots)
    .where(and(eq(kpiSnapshots.orgId, actor.orgId), gte(kpiSnapshots.capturedOn, since)))
    .orderBy(kpiSnapshots.capturedOn);
  const byKpi = new Map<string, typeof rows>();
  for (const r of rows) byKpi.set(r.kpi, [...(byKpi.get(r.kpi) ?? []), r]);
  return [...byKpi.entries()].map(([kpi, series]) => {
    const last = series[series.length - 1];
    return {
      kpi,
      label: kpiLabel(kpi),
      value: Number(last.value),
      sampleSize: last.sampleSize,
      baseline: last.baseline === null ? null : Number(last.baseline),
      baselineVersion: last.baselineVersion,
      status: last.status,
      capturedOn: last.capturedOn,
      series: series.map((s) => ({ date: s.capturedOn, value: Number(s.value) })),
    };
  });
}
