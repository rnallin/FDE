import { describe, it, expect, beforeAll, afterAll } from "vitest";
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
    expect(roi.valueBrl).toBeCloseTo((110 / 60) * 85);
    expect(roi.llmCostUsd).toBeCloseTo(100);
    const suporte = roi.byDepartment.find((d) => d.department === "Suporte");
    expect(suporte).toBeDefined();
    // 100 > 2 * avg(10) => anomaly
    expect(roi.anomalies.some((a) => a.includes("Suporte"))).toBe(true);
  });
});
