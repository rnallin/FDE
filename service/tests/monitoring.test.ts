process.env.DATABASE_URL = "pglite:memory";
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.AI_GATEWAY_API_KEY;

import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { and, eq } from "drizzle-orm";
import { InngestTestEngine } from "@inngest/test";
import { NextRequest } from "next/server";
import { getDb, type Db } from "@/lib/db/client";
import {
  alerts,
  approvals,
  briefings,
  connectors,
  kpiSnapshots,
  monitors,
  organization,
  orgSettings,
  reports,
  runs,
} from "@/lib/db/schema";
import { encrypt } from "@/lib/governance/crypto";
import { ForbiddenError, type Actor } from "@/lib/governance/rbac";
import { sendPendingAlerts } from "@/lib/monitoring/alerts";
import * as jobs from "@/lib/monitoring/jobs";
import { monitorOrg, monitorTick } from "@/lib/monitoring/inngest";
import {
  acknowledgeAlert,
  getMonitor,
  kpiHistory,
  listAlerts,
  saveMonitor,
} from "@/lib/services/monitoring";
import { askFde, decideApproval, startAudit } from "@/lib/services/runs";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";
import type { RunState } from "@/lib/harness/types";

const DAY = 86_400_000;
const WEBHOOK = "https://hooks.slack.com/services/T000/B000/abc123";
const COMPANY = "Empresa Sigilosa Ltda";
let db: Db;
let n = 0;

/** A fresh org with the demo connector, so tests do not share state. */
async function newOrg(): Promise<{ orgId: string; owner: Actor }> {
  const orgId = `org-mon-${++n}`;
  await db.insert(organization).values({ id: orgId, name: COMPANY, slug: orgId });
  await db.insert(briefings).values({ orgId, companyName: COMPANY });
  await db.insert(connectors).values({
    orgId,
    type: "demo",
    name: "Demo",
    configEncrypted: encrypt("{}"),
  });
  return { orgId, owner: { id: "u1", type: "user", orgId, role: "owner" } };
}

beforeAll(async () => {
  db = (await getDb()).db;
});
beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("monitor settings", () => {
  it("accepts only Slack webhooks and never returns the secret", async () => {
    const { owner, orgId } = await newOrg();
    for (const bad of [
      "http://169.254.169.254/latest/meta-data",
      "https://hooks.slack.com.evil.com/services/T/B/x",
      "https://hooks.slack.com@evil.com/services/T/B/x",
      "http://hooks.slack.com/services/T/B/x",
    ]) {
      await expect(
        saveMonitor(owner, { enabled: true, reauditEvery: "never", slackWebhookUrl: bad }),
      ).rejects.toThrow(/Slack/);
    }
    const saved = await saveMonitor(owner, {
      enabled: true,
      reauditEvery: "weekly",
      slackWebhookUrl: WEBHOOK,
    });
    expect(saved?.hasSlack).toBe(true);
    expect(JSON.stringify(saved)).not.toContain("abc123");
    const [row] = await db.select().from(monitors).where(eq(monitors.orgId, orgId));
    expect(row.slackWebhookEncrypted).not.toContain("abc123");
  });

  it("needs an admin, and saving again keeps the re-audit date and the webhook", async () => {
    const { owner } = await newOrg();
    await expect(
      saveMonitor({ ...owner, role: "operator" }, { enabled: true, reauditEvery: "weekly" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const t0 = new Date("2026-12-01T00:00:00Z");
    await saveMonitor(owner, { enabled: true, reauditEvery: "weekly", slackWebhookUrl: WEBHOOK }, t0);
    const again = await saveMonitor(
      owner,
      { enabled: true, reauditEvery: "weekly" },
      new Date(t0.getTime() + 5 * DAY),
    );
    expect(again?.nextReauditAt?.getTime()).toBe(t0.getTime() + 7 * DAY);
    expect(again?.hasSlack).toBe(true);
  });
});

describe("daily KPI check", () => {
  it("compares with the State of Work, alerts once and costs no tokens", async () => {
    const { orgId, owner } = await newOrg();
    const now = new Date();
    await saveMonitor(owner, { enabled: true, reauditEvery: "never" }, now);
    const run = await startAudit(owner);
    expect(run.status).toBe("awaiting_approval");

    expect(await jobs.runKpiCheck(orgId, now)).toMatchObject({ checked: true, kpis: 4, alerts: 0 });
    expect(await jobs.runKpiCheck(orgId, now)).toMatchObject({ checked: false }); // not due

    // pretend the baseline was much better than what the data shows today
    const [report] = await db.select().from(reports).where(eq(reports.orgId, orgId));
    const content = report.content as StateOfWorkContent;
    for (const p of content.processes)
      for (const i of p.indicators) if (i.id === "ap_touchless_rate") i.value = 0.95;
    await db.update(reports).set({ content }).where(eq(reports.id, report.id));

    const nextDay = new Date(now.getTime() + DAY);
    expect(await jobs.runKpiCheck(orgId, nextDay)).toMatchObject({ kpis: 4, alerts: 1 });
    expect(await jobs.runKpiCheck(orgId, new Date(now.getTime() + 2 * DAY))).toMatchObject({ alerts: 0 });
    const open = await listAlerts(owner, "open");
    expect(open).toHaveLength(1);
    expect(open[0].title).toBe("Faturas sem toque humano piorou");
    expect(open[0].message).toContain("95% no State of Work v1 → 65,2% agora (46 registros)");

    const history = await kpiHistory(owner, new Date(now.getTime() + 2 * DAY));
    expect(history.find((k) => k.kpi === "ap_touchless_rate")).toMatchObject({ status: "worse" });
    expect(history.find((k) => k.kpi === "ap_touchless_rate")!.series).toHaveLength(3);
  });

  it("a daily cron that fires a few seconds early still runs every day", async () => {
    const { orgId, owner } = await newOrg();
    let at = new Date("2026-12-01T09:00:30Z");
    await saveMonitor(owner, { enabled: true, reauditEvery: "weekly" }, at);
    for (let i = 0; i < 3; i++) {
      expect(await jobs.runKpiCheck(orgId, at)).toMatchObject({ checked: true });
      at = new Date(at.getTime() + DAY - 10_000);
    }
  });

  it("a repeated check on the same day overwrites instead of duplicating", async () => {
    const { orgId, owner } = await newOrg();
    const now = new Date();
    for (let i = 0; i < 2; i++) {
      await saveMonitor(owner, { enabled: true, reauditEvery: "never" }, now);
      await db.update(monitors).set({ nextCheckAt: now }).where(eq(monitors.orgId, orgId));
      await jobs.runKpiCheck(orgId, now);
    }
    const rows = await db.select().from(kpiSnapshots).where(eq(kpiSnapshots.orgId, orgId));
    expect(rows).toHaveLength(4);
    expect(rows.every((r) => r.status === "no_baseline")).toBe(true);
  });

  it("alerts are scoped to the org", async () => {
    const a = await newOrg();
    const b = await newOrg();
    await jobs.reportJobFailure(a.orgId, "kpis");
    const [alert] = await listAlerts(a.owner);
    expect(await listAlerts(b.owner)).toHaveLength(0);
    await expect(acknowledgeAlert(b.owner, alert.id)).rejects.toThrow(/não encontrado/);
    await acknowledgeAlert(a.owner, alert.id);
    expect((await listAlerts(a.owner))[0].status).toBe("acknowledged");
  });
});

describe("Slack delivery", () => {
  it("sends escaped text once and retries after a failure", async () => {
    const { orgId } = await newOrg();
    await db.insert(alerts).values({
      orgId,
      kind: "budget",
      severity: "critical",
      title: "Orçamento <!channel> & mais",
      message: "m",
      dedupeKey: "k",
    });
    const down = vi.fn().mockResolvedValue(new Response(null, { status: 500 }));
    await expect(sendPendingAlerts(db, orgId, WEBHOOK, { fetch: down })).rejects.toThrow("500");
    const ok = vi.fn().mockResolvedValue(new Response("ok"));
    expect(await sendPendingAlerts(db, orgId, WEBHOOK, { fetch: ok })).toBe(1);
    expect(await sendPendingAlerts(db, orgId, WEBHOOK, { fetch: ok })).toBe(0);
    expect(ok).toHaveBeenCalledTimes(1);
    const [, init] = ok.mock.calls[0];
    expect(JSON.parse(init.body).text).toContain("&lt;!channel&gt; &amp; mais");
    expect(init.redirect).toBe("error");
  });

  it("an alert is sent later when the process died before sending it", async () => {
    const { orgId } = await newOrg();
    const at = (min: number) => new Date(Date.UTC(2026, 11, 19, 12, min));
    await db.insert(alerts).values({
      orgId, kind: "budget", severity: "critical", title: "t", message: "m", dedupeKey: "k",
      claimedAt: at(0), // taken, never sent
    });
    const slack = vi.fn().mockImplementation(async () => new Response("ok"));
    expect(await sendPendingAlerts(db, orgId, WEBHOOK, { fetch: slack, now: at(4) })).toBe(0);
    expect(await sendPendingAlerts(db, orgId, WEBHOOK, { fetch: slack, now: at(6) })).toBe(1);
    expect(await sendPendingAlerts(db, orgId, WEBHOOK, { fetch: slack, now: at(30) })).toBe(0);
  });

  it("the cron and Inngest together send each alert once", async () => {
    const { orgId } = await newOrg();
    await db.insert(alerts).values(
      ["a", "b"].map((k) => ({
        orgId, kind: "budget" as const, severity: "warning" as const, title: k, message: "m", dedupeKey: k,
      })),
    );
    const slack = vi.fn().mockImplementation(async () => new Response("ok"));
    const sent = await Promise.all([1, 2, 3].map(() => sendPendingAlerts(db, orgId, WEBHOOK, { fetch: slack })));
    expect(sent.sort()).toEqual([0, 0, 2]);
    expect(slack).toHaveBeenCalledTimes(1);
  });
});

describe("run maintenance", () => {
  it("expires an unanswered approval and closes the run", async () => {
    const { orgId, owner } = await newOrg();
    const run = await startAudit(owner);
    expect(await jobs.orgsWithWork()).not.toContain(orgId); // nothing to do yet
    const later = new Date(Date.now() + 2 * DAY);
    expect(await jobs.orgsWithWork(later)).toContain(orgId);
    expect(await jobs.maintainRuns(orgId, later)).toMatchObject({ expired: 1, resumed: 1 });
    const [r] = await db.select().from(runs).where(eq(runs.id, run.id));
    expect(r.status).toBe("done");
  });

  it("resumes a run whose decision was saved but never resumed", async () => {
    const { orgId, owner } = await newOrg();
    const run = await startAudit(owner);
    const id = (run.state as RunState).pendingApprovalId!;
    await db.update(approvals).set({ status: "approved" }).where(eq(approvals.id, id));
    expect(await jobs.orgsWithWork()).toContain(orgId);
    await jobs.maintainRuns(orgId);
    const [r] = await db.select().from(runs).where(eq(runs.id, run.id));
    expect(r.currentNode).toBe("approve_deploy"); // moved on, and stopped at the next human gate
    expect(r.status).toBe("awaiting_approval");
  });

  it("fails a run whose process died and tells the org", async () => {
    const { orgId, owner } = await newOrg();
    await db.insert(runs).values({
      orgId,
      status: "running",
      updatedAt: new Date(Date.now() - 3_600_000),
    });
    expect(await jobs.maintainRuns(orgId)).toMatchObject({ stuck: 1 });
    expect((await listAlerts(owner))[0].title).toBe("Auditoria interrompida");
  });
});

describe("scheduled re-audit", () => {
  it("runs once when due, stops at the human gate and does not pile up", async () => {
    const { orgId, owner } = await newOrg();
    const t0 = new Date(Date.now() - 8 * DAY);
    await saveMonitor(owner, { enabled: true, reauditEvery: "weekly" }, t0);
    const now = new Date();
    const results = await Promise.all([jobs.runReaudit(orgId, now), jobs.runReaudit(orgId, now)]);
    expect(results.filter((r) => r.result === "started")).toHaveLength(1);
    const mine = await db.select().from(runs).where(eq(runs.orgId, orgId));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ status: "awaiting_approval", createdBy: "monitor" });

    const nextWeek = new Date(now.getTime() + 8 * DAY);
    expect((await jobs.runReaudit(orgId, nextWeek)).result).toBe("run_in_progress");
  });

  it("the background actor can never decide an approval", async () => {
    const { orgId, owner } = await newOrg();
    const run = await startAudit(owner);
    const id = (run.state as RunState).pendingApprovalId!;
    await expect(
      decideApproval(jobs.systemActor(orgId), id, "approve"),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("an unreadable org key stops the job instead of billing the platform", async () => {
    const { orgId, owner } = await newOrg();
    await db
      .insert(orgSettings)
      .values({ orgId, modelProvider: "anthropic", modelKeyEncrypted: "v1:bad:bad:bad" });
    await saveMonitor(owner, { enabled: true, reauditEvery: "weekly" }, new Date(Date.now() - 8 * DAY));
    expect((await jobs.runReaudit(orgId)).result).toBe("failed");
    expect(await db.select().from(runs).where(eq(runs.orgId, orgId))).toHaveLength(0);
  });
});

describe("schedulers", () => {
  it("Inngest sees ids and counts only, never customer data", async () => {
    const { orgId, owner } = await newOrg();
    await saveMonitor(
      owner,
      { enabled: true, reauditEvery: "weekly" },
      new Date(Date.now() - 8 * DAY),
    );
    const t = new InngestTestEngine({
      function: monitorOrg,
      events: [{ name: "forward/org.tick", data: { orgId } }],
    });
    const { result, state } = await t.execute();
    expect(result).toEqual({ failed: [] });
    const outputs = JSON.stringify(await Promise.all(Object.values(state)));
    expect(outputs).toContain('"checked":true');
    expect(outputs).toContain('"result":"started"');
    expect(outputs).not.toContain(COMPANY);
    expect(outputs).not.toMatch(/R\$|fatura|invoice|@/i);
    expect(outputs.length).toBeLessThan(1000);
  });

  it("a job error reaches the scheduler without its original message", async () => {
    const { orgId, owner } = await newOrg();
    await saveMonitor(owner, { enabled: true, reauditEvery: "never" });
    await db
      .update(connectors)
      .set({ type: "postgres", configEncrypted: encrypt('{"url":"postgres://u:SECRET@db/x"}') })
      .where(eq(connectors.orgId, orgId));
    await expect(jobs.runJob("kpis", orgId)).rejects.toThrow(/^job kpis failed$/);
  });

  it("an unreadable model key does not block the steps that need no model", async () => {
    const { orgId, owner } = await newOrg();
    const run = await startAudit(owner);
    await db
      .insert(orgSettings)
      .values({ orgId, modelProvider: "anthropic", modelKeyEncrypted: "v1:bad:bad:bad" });
    await saveMonitor(owner, { enabled: true, reauditEvery: "never" });
    expect(await jobs.runKpiCheck(orgId)).toMatchObject({ checked: true });
    // the silence of the blocked calls is reported
    expect((await listAlerts(owner)).map((a) => a.title)).toContain("Chave de modelo ilegível");
    // rejecting the plan still closes the run
    await decideApproval(owner, (run.state as RunState).pendingApprovalId!, "reject");
    const [closed] = await db.select().from(runs).where(eq(runs.id, run.id));
    expect(closed.status).not.toBe("awaiting_approval");
    await expect(askFde(owner, "Qual o gargalo?")).rejects.toThrow(/chave de modelo/);
  });

  it("monitor-tick fans out one event per org with work", async () => {
    const t = new InngestTestEngine({
      function: monitorTick,
      steps: [
        { id: "list-orgs", handler: () => ["o1", "o2"] },
        { id: "fan-out", handler: () => ({ ids: [] }) },
      ],
    });
    const { result, ctx } = await t.execute();
    expect(result).toEqual({ orgs: 2 });
    expect(ctx.step.sendEvent).toHaveBeenCalledWith("fan-out", [
      { name: "forward/org.tick", data: { orgId: "o1" } },
      { name: "forward/org.tick", data: { orgId: "o2" } },
    ]);
  });

  it("the Inngest endpoint is closed without a key and refuses unsigned calls", async () => {
    const call = async () => {
      vi.resetModules();
      const { POST } = await import("@/app/api/inngest/route");
      return POST(
        new NextRequest("http://localhost/api/inngest?fnId=forward-monitor-org&stepId=step", {
          method: "POST",
          body: JSON.stringify({ event: { name: "forward/org.tick", data: { orgId: "x" } } }),
        }),
        {},
      );
    };
    vi.stubEnv("INNGEST_DEV", "");
    vi.stubEnv("INNGEST_SIGNING_KEY", "");
    expect((await call()).status).toBe(404);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("INNGEST_DEV", "1"); // a leftover dev flag must not turn signatures off
    expect((await call()).status).toBe(404);
    vi.stubEnv("INNGEST_SIGNING_KEY", "signkey-test-0123456789abcdef0123456789abcdef");
    expect((await call()).status).toBe(401);
    // a signing key closes the endpoint on any environment
    vi.stubEnv("NODE_ENV", "development");
    expect((await call()).status).toBe(401);
  });

  it("the cron route needs its secret and runs every org", async () => {
    const { GET } = await import("@/app/api/cron/tick/route");
    const req = (auth?: string) =>
      new Request("http://localhost/api/cron/tick", { headers: auth ? { authorization: auth } : {} });
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(req("Bearer undefined"))).status).toBe(401);
    vi.stubEnv("CRON_SECRET", "cron-secret-for-tests");
    expect((await GET(req("Bearer wrong"))).status).toBe(401);

    const { orgId, owner } = await newOrg();
    await saveMonitor(owner, { enabled: true, reauditEvery: "never" });
    const res = await GET(req("Bearer cron-secret-for-tests"));
    expect(res.status).toBe(200);
    const done = await db
      .select()
      .from(kpiSnapshots)
      .where(and(eq(kpiSnapshots.orgId, orgId), eq(kpiSnapshots.kpi, "ap_touchless_rate")));
    expect(done).toHaveLength(1);
    expect((await getMonitor(owner))!.nextCheckAt.getTime()).toBeGreaterThan(Date.now());
  });
});
