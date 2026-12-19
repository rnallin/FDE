import { and, eq, inArray, isNotNull, isNull, lt, lte, notExists, or } from "drizzle-orm";
import { getDb, type Db } from "@/lib/db/client";
import { alerts, approvals, briefings, monitors, runs } from "@/lib/db/schema";
import { audit } from "@/lib/governance/audit";
import { expireStale } from "@/lib/governance/approvals";
import { assertWithinBudget, BudgetExceededError } from "@/lib/governance/budget";
import { decrypt } from "@/lib/governance/crypto";
import type { Actor } from "@/lib/governance/rbac";
import { buildContext, orgModel } from "@/lib/harness/context";
import { resumeRun } from "@/lib/harness/runner";
import { startAudit } from "@/lib/services/runs";
import { raiseAlert, sendPendingAlerts } from "./alerts";
import { checkKpis } from "./kpis";

/**
 * Background jobs, independent of the scheduler. Inngest (hourly) and the
 * Vercel cron (daily safety net) both call these functions, and each one is
 * safe to repeat. Results carry ids and counts only, never customer data:
 * Inngest stores step results outside Brazil (AGENTS.md rule 10).
 */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/**
 * Slack in the next due date. A scheduler that fires at the same time every day
 * may be seconds early; without it, a daily cron would skip every other day.
 */
const SLACK_MS = HOUR_MS;
/** Longer than any function may live (maxDuration is 5 min): the process died. */
const STUCK_AFTER_MS = 30 * 60_000;
const stuckBefore = (now: Date) => new Date(now.getTime() - STUCK_AFTER_MS);

export type ReauditEvery = (typeof monitors.$inferSelect)["reauditEvery"];
const REAUDIT_DAYS: Record<Exclude<ReauditEvery, "never">, number> = {
  weekly: 7,
  monthly: 30,
  quarterly: 91,
};

export function nextReaudit(every: ReauditEvery, from: Date): Date | null {
  return every === "never" ? null : new Date(from.getTime() + REAUDIT_DAYS[every] * DAY_MS);
}

/** Background work acts as an operator: it can audit, but never approve. */
export function systemActor(orgId: string): Actor {
  return { id: "monitor", type: "system", orgId, role: "operator" };
}

async function database(): Promise<Db> {
  return (await getDb()).db;
}

/**
 * Orgs with something to do right now. Idle orgs are left out on purpose: each
 * one listed costs scheduler executions every hour.
 */
export async function orgsWithWork(now: Date = new Date()): Promise<string[]> {
  const db = await database();
  const groups = await Promise.all([
    db
      .selectDistinct({ orgId: approvals.orgId })
      .from(approvals)
      .where(and(eq(approvals.status, "pending"), lt(approvals.expiresAt, now))),
    // decided, but the process died before resuming the run
    db
      .selectDistinct({ orgId: runs.orgId })
      .from(runs)
      .where(
        and(
          eq(runs.status, "awaiting_approval"),
          notExists(
            db
              .select({ id: approvals.id })
              .from(approvals)
              .where(and(eq(approvals.runId, runs.id), eq(approvals.status, "pending"))),
          ),
        ),
      ),
    db
      .selectDistinct({ orgId: runs.orgId })
      .from(runs)
      .where(and(eq(runs.status, "running"), lt(runs.updatedAt, stuckBefore(now)))),
    db
      .select({ orgId: monitors.orgId })
      .from(monitors)
      .where(
        and(
          eq(monitors.enabled, true),
          or(
            lte(monitors.nextCheckAt, now),
            and(isNotNull(monitors.nextReauditAt), lte(monitors.nextReauditAt, now)),
          ),
        ),
      ),
    // alerts raised outside a check, or whose Slack delivery failed
    db
      .selectDistinct({ orgId: monitors.orgId })
      .from(monitors)
      .innerJoin(alerts, eq(alerts.orgId, monitors.orgId))
      .where(
        and(
          eq(monitors.enabled, true),
          isNotNull(monitors.slackWebhookEncrypted),
          eq(alerts.status, "open"),
          isNull(alerts.notifiedAt),
        ),
      ),
  ]);
  return [...new Set(groups.flat().map((r) => r.orgId))];
}

/** Expires old approvals, resumes decided runs and closes dead ones. */
export async function maintainRuns(
  orgId: string,
  now: Date = new Date(),
): Promise<{ expired: number; resumed: number; stuck: number }> {
  const db = await database();
  const actor = systemActor(orgId);
  const expired = await expireStale(db, actor, now);

  const dead = await db
    .update(runs)
    .set({ status: "failed", updatedAt: now })
    .where(
      and(
        eq(runs.orgId, orgId),
        eq(runs.status, "running"),
        lt(runs.updatedAt, stuckBefore(now)),
      ),
    )
    .returning({ id: runs.id });
  for (const r of dead) {
    await audit(db, actor, "run.failed", r.id, { reason: "interrupted" });
    await raiseAlert(db, orgId, {
      kind: "run_failed",
      severity: "warning",
      title: "Auditoria interrompida",
      message: `A auditoria ${r.id.slice(0, 8)} parou no meio do caminho e foi encerrada. Inicie outra em Auditorias.`,
      dedupeKey: `run:${r.id}`,
    });
  }

  const parked = await db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.orgId, orgId), eq(runs.status, "awaiting_approval")));
  let resumed = 0;
  if (parked.length > 0) {
    const ctx = await buildContext(actor);
    for (const r of parked) {
      // a no-op while the approval is still pending
      const run = await resumeRun(ctx, r.id);
      if (run.status !== "awaiting_approval") resumed++;
    }
  }
  return { expired, resumed, stuck: dead.length };
}

/** Daily KPI check, if due. No model call, so it costs nothing in tokens. */
export async function runKpiCheck(
  orgId: string,
  now: Date = new Date(),
): Promise<{ checked: boolean; kpis: number; alerts: number }> {
  const db = await database();
  const [monitor] = await db
    .select({ orgId: monitors.orgId })
    .from(monitors)
    .where(
      and(eq(monitors.orgId, orgId), eq(monitors.enabled, true), lte(monitors.nextCheckAt, now)),
    );
  if (!monitor) return { checked: false, kpis: 0, alerts: 0 };
  const ctx = await buildContext(systemActor(orgId));
  const result = await checkKpis({ ...ctx, now: () => now });
  // moved only after success, so a failed check is retried
  await db
    .update(monitors)
    .set({ nextCheckAt: new Date(now.getTime() + DAY_MS - SLACK_MS) })
    .where(eq(monitors.orgId, orgId));
  return { checked: true, ...result };
}

export type ReauditResult =
  | "not_due"
  | "run_in_progress"
  | "no_briefing"
  | "over_budget"
  | "started"
  | "failed";

/**
 * Starts the scheduled re-audit, if due. It stops at the human plan gate like
 * any other run. The date is claimed first: a retry must not pay twice.
 */
export async function runReaudit(
  orgId: string,
  now: Date = new Date(),
): Promise<{ result: ReauditResult; runId?: string }> {
  const db = await database();
  const due = and(
    eq(monitors.orgId, orgId),
    eq(monitors.enabled, true),
    isNotNull(monitors.nextReauditAt),
    lte(monitors.nextReauditAt, now),
  );
  const [monitor] = await db.select().from(monitors).where(due);
  if (!monitor) return { result: "not_due" };

  // a run waiting for a person blocks the next one: plans must not pile up
  const [open] = await db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.orgId, orgId), inArray(runs.status, ["awaiting_approval", "running"])))
    .limit(1);
  if (open) return { result: "run_in_progress" };

  const claimed = await db
    .update(monitors)
    .set({
      nextReauditAt: nextReaudit(monitor.reauditEvery, new Date(now.getTime() - SLACK_MS)),
    })
    .where(due)
    .returning({ orgId: monitors.orgId });
  if (claimed.length === 0) return { result: "not_due" };

  const [briefing] = await db
    .select({ id: briefings.id })
    .from(briefings)
    .where(eq(briefings.orgId, orgId))
    .limit(1);
  if (!briefing) return { result: "no_briefing" };

  const day = now.toISOString().slice(0, 10);
  const actor = systemActor(orgId);
  const failed = async (title: string, message: string) => {
    await raiseAlert(db, orgId, {
      kind: "run_failed",
      severity: "warning",
      title,
      message,
      dedupeKey: `reaudit:${day}`,
    });
  };
  try {
    const model = await orgModel(db, orgId);
    await assertWithinBudget(db, orgId, { platformBilled: model.platformBilled, now });
    const run = await startAudit(actor);
    if (run.status === "failed") {
      await failed(
        "Reauditoria agendada falhou",
        `A auditoria ${run.id.slice(0, 8)} falhou. Veja o passo com erro em Auditorias.`,
      );
      return { result: "failed", runId: run.id };
    }
    return { result: "started", runId: run.id };
  } catch (e) {
    if (e instanceof BudgetExceededError) {
      await failed("Reauditoria agendada não rodou", e.message);
      return { result: "over_budget" };
    }
    console.error("[monitoring] re-audit failed", orgId, e instanceof Error ? e.name : "error");
    await failed(
      "Reauditoria agendada falhou",
      "A auditoria não pôde começar. Confira os conectores e a chave de modelo.",
    );
    return { result: "failed" };
  }
}

/** Sends new alerts to the org's Slack, when it has a webhook. */
export async function notify(orgId: string, now: Date = new Date()): Promise<{ sent: number }> {
  const db = await database();
  const [monitor] = await db
    .select({ webhook: monitors.slackWebhookEncrypted })
    .from(monitors)
    .where(and(eq(monitors.orgId, orgId), eq(monitors.enabled, true)));
  if (!monitor?.webhook) return { sent: 0 };
  return { sent: await sendPendingAlerts(db, orgId, decrypt(monitor.webhook), { now }) };
}

/** An org's job failed for good: tell the org, without the raw error. */
export async function reportJobFailure(
  orgId: string,
  job: JobName,
  now: Date = new Date(),
): Promise<void> {
  await raiseAlert(await database(), orgId, {
    kind: "monitor_error",
    severity: "warning",
    title: "Monitoramento com falha",
    message: `${JOB_LABEL[job]} em ${now.toISOString().slice(0, 10)}. Confira os conectores e as chaves.`,
    dedupeKey: `monitor:${job}:${now.toISOString().slice(0, 10)}`,
  });
}

export const JOBS = {
  maintain: maintainRuns,
  kpis: runKpiCheck,
  reaudit: runReaudit,
  notify,
} as const;
export type JobName = keyof typeof JOBS;
const JOB_LABEL: Record<JobName, string> = {
  maintain: "Não foi possível atualizar as auditorias em aberto",
  kpis: "Não foi possível medir os KPIs",
  reaudit: "Não foi possível iniciar a reauditoria",
  notify: "Não foi possível enviar os alertas ao Slack",
};

/**
 * Runs one job and hides the original error from the scheduler: messages can
 * quote customer data or connection strings.
 */
export async function runJob(job: JobName, orgId: string, now: Date = new Date()) {
  try {
    return await JOBS[job](orgId, now);
  } catch (e) {
    console.error(`[monitoring] ${job} failed`, orgId, e instanceof Error ? e.name : "error");
    throw new Error(`job ${job} failed`);
  }
}

/** Everything inline, one org at a time: used by the Vercel cron. */
export async function tick(
  now: Date = new Date(),
): Promise<{ orgs: number; failures: number }> {
  const orgIds = await orgsWithWork(now);
  let failures = 0;
  for (const orgId of orgIds) {
    for (const job of Object.keys(JOBS) as JobName[]) {
      try {
        await runJob(job, orgId, now);
      } catch {
        failures++;
        // reporting can fail too (same database): the next org still gets its turn
        await reportJobFailure(orgId, job, now).catch(() =>
          console.error(`[monitoring] could not report ${job}`, orgId),
        );
      }
    }
  }
  return { orgs: orgIds.length, failures };
}
