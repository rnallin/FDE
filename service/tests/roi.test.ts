import { DEFAULT_HOURLY_BRL } from "@/lib/roi/hourly";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { usageEvents } from "@/lib/db/schema";
import { summarizeRoi } from "@/lib/roi/metrics";
import { testDb, actor, type Db } from "./helpers";
import type { DbHandle } from "@/lib/db/client";

let handle: DbHandle;
let db: Db;
const owner = actor();

const P = 24 * 3600 * 1000;
const now = new Date("2026-11-05T00:00:00Z");
const from = new Date(now.getTime() - P);

beforeAll(async () => {
  handle = await testDb();
  db = handle.db;
  // current period: Suporte llm spend 100, automation savings
  await db.insert(usageEvents).values([
    {
      orgId: owner.orgId,
      department: "Suporte",
      kind: "llm",
      model: "mock",
      costUsd: "100",
      createdAt: now,
    },
    {
      orgId: owner.orgId,
      department: "Suporte",
      kind: "automation",
      model: "ticket_triage",
      items: 10,
      minutesSaved: "110",
      createdAt: now,
    },
  ]);
  // trailing 4 periods: 10 each
  for (let i = 1; i <= 4; i++) {
    await db.insert(usageEvents).values({
      orgId: owner.orgId,
      department: "Suporte",
      kind: "llm",
      model: "mock",
      costUsd: "10",
      createdAt: new Date(from.getTime() - i * P + 1000),
    });
  }
});
afterAll(() => handle.close());

describe("roi metrics", () => {
  it("aggregates savings and flags spend anomalies", async () => {
    const roi = await summarizeRoi(db, owner, {
      from,
      to: new Date(now.getTime() + 1000),
    });
    expect(roi.itemsProcessed).toBe(10);
    expect(roi.hoursSaved).toBeCloseTo(110 / 60);
    expect(roi.valueBrl).toBeCloseTo((110 / 60) * DEFAULT_HOURLY_BRL);
    expect(roi.llmCostUsd).toBeCloseTo(100);
    const suporte = roi.byDepartment.find((d) => d.department === "Suporte");
    expect(suporte).toBeDefined();
    // 100 > 2 * avg(10) => anomaly
    expect(roi.anomalies.some((a) => a.includes("Suporte"))).toBe(true);
  });

  it("counts each automation's history once and shares over what was received", async () => {
    const orgId = "org-b";
    const at = (h: number) => new Date(now.getTime() - h * 3600 * 1000);
    const replay = { orgId, department: "Contábil", kind: "automation" as const, model: "ap_invoice_triage" };
    const summary = () => summarizeRoi(db, { ...owner, orgId }, { from, to: now });
    expect((await summary()).automatedPct).toBeNull(); // nothing tested yet is not 0% nor 100%
    await db.insert(usageEvents).values([
      { ...replay, items: 20, itemsReceived: 46, minutesSaved: "200", createdAt: at(5) },
      { ...replay, items: 30, itemsReceived: 46, minutesSaved: "300", createdAt: at(2) }, // same history again
    ]);
    const roi = await summary();
    expect(roi.itemsProcessed).toBe(30);
    expect(roi.hoursSaved).toBeCloseTo(5);
    expect(roi.automatedPct).toBeCloseTo((30 / 46) * 100);
  });

  it("the exchange rate always carries its source", async () => {
    const rate = async () => (await summarizeRoi(db, owner, { from, to: now })).usdBrl;
    vi.stubEnv("USD_BRL", "");
    expect((await rate()).source).toMatch(/Banco Central/);
    vi.stubEnv("USD_BRL", "6.1");
    expect(await rate()).toEqual({ value: 6.1, source: "configuração USD_BRL" });
    vi.unstubAllEnvs();
  });
});
