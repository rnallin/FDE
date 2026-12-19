import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { budgets, organization, usageEvents } from "@/lib/db/schema";
import { createRoutedModel, getModel, GATEWAY_DEFAULTS, type ModelDriver } from "@/lib/agent/model";
import { assertWithinBudget, budgetStatuses, BudgetExceededError, PlatformCapError } from "@/lib/governance/budget";
import type { DbHandle } from "@/lib/db/client";
import { ORG_A, ORG_B, testDb, type Db } from "./helpers";

let handle: DbHandle;
let db: Db;
const now = new Date("2026-12-15T12:00:00Z");

beforeAll(async () => {
  handle = await testDb();
  db = handle.db;
  const llm = (orgId: string, department: string | null, costUsd: string, createdAt: Date) => ({
    orgId,
    department,
    kind: "llm" as const,
    costUsd,
    createdAt,
  });
  await db.insert(usageEvents).values([
    llm(ORG_A, null, "6", now),
    llm(ORG_A, "Receita & RevOps", "5", now),
    llm(ORG_A, null, "500", new Date("2026-11-30T23:59:59Z")), // previous month
    llm(ORG_B, null, "25", now),
  ]);
});
afterAll(() => handle.close());
afterEach(() => vi.unstubAllEnvs());

describe("LLM budgets", () => {
  it("without a budget, the platform default applies only while the platform pays", async () => {
    await expect(
      assertWithinBudget(db, ORG_B, { platformBilled: true, now }),
    ).rejects.toBeInstanceOf(BudgetExceededError); // 25 > default 20
    await expect(assertWithinBudget(db, ORG_B, { platformBilled: false, now })).resolves.toBeUndefined();
    await expect(assertWithinBudget(db, ORG_A, { platformBilled: true, now })).resolves.toBeUndefined();
  });

  it("'Geral' sums every department of the month and ignores other orgs and months", async () => {
    await db.insert(budgets).values([
      { orgId: ORG_A, department: "Geral", monthlyLimitUsd: "12" },
      { orgId: ORG_A, department: "Receita & RevOps", monthlyLimitUsd: "5" },
    ]);
    const s = await budgetStatuses(db, ORG_A, { platformBilled: true, now });
    expect(s.find((b) => b.department === "Geral")).toMatchObject({ spendUsd: 11, status: "alerta" });
    // a department over its limit blocks only its own calls
    await expect(
      assertWithinBudget(db, ORG_A, { department: "Receita & RevOps", now }),
    ).rejects.toThrow(/Receita & RevOps/);
    await expect(assertWithinBudget(db, ORG_A, { now })).resolves.toBeUndefined();
  });

  it("an org can lower the platform cap but not lift it", async () => {
    const geral = (platformBilled: boolean) =>
      budgetStatuses(db, ORG_B, { platformBilled, now }).then((s) =>
        s.find((b) => b.department === "Geral"),
      );
    const set = (monthlyLimitUsd: string) =>
      db
        .insert(budgets)
        .values({ orgId: ORG_B, department: "Geral", monthlyLimitUsd })
        .onConflictDoUpdate({ target: [budgets.orgId, budgets.department], set: { monthlyLimitUsd } });
    await set("9999");
    expect(await geral(true)).toMatchObject({ limitUsd: 20, isPlatformCap: true });
    expect(await geral(false)).toMatchObject({ limitUsd: 9999, isPlatformCap: false });
    await set("7");
    expect(await geral(true)).toMatchObject({ limitUsd: 7, isPlatformCap: false });
  });

  it("a blocked call never reaches the provider", async () => {
    const driver: ModelDriver = { generateObject: vi.fn(), decide: vi.fn() };
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver, { platformBilled: true });
    await db.update(budgets).set({ monthlyLimitUsd: "0" }).where(eq(budgets.orgId, ORG_B));
    const meta = { db, orgId: ORG_B };
    const unused = () => {
      throw new Error("unused");
    };
    await expect(
      model.generateObject({ task: "reason", schema: z.object({}), system: "", prompt: "x", mock: unused, ...meta }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    await expect(
      model.decide({ state: "x", questions: { q: { type: "boolean" } }, mock: unused, ...meta }),
    ).rejects.toBeInstanceOf(BudgetExceededError);
    expect(driver.generateObject).not.toHaveBeenCalled();
    expect(driver.decide).not.toHaveBeenCalled();
  });

  it("parallel calls see each other: the limit is passed by one call at most", async () => {
    await db.insert(organization).values({ id: "org-par", name: "P", slug: "org-par" });
    await db.insert(budgets).values({ orgId: "org-par", department: "Geral", monthlyLimitUsd: "0.05" });
    const costUsd = 0.01;
    const driver: ModelDriver = {
      generateObject: vi.fn(async () => {
        await new Promise((ok) => setTimeout(ok, 20));
        return { object: {}, inputTokens: 10, outputTokens: 10, costUsd };
      }),
    };
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver, { platformBilled: true });
    const call = () =>
      model.generateObject({ task: "reason", schema: z.object({}), system: "s", prompt: "x", mock: () => ({}), db, orgId: "org-par" });
    const results = await Promise.allSettled(Array.from({ length: 12 }, call));
    const paid = results.filter((r) => r.status === "fulfilled").length;
    expect(paid).toBeLessThanOrEqual(3); // each call reserves about US$ 0.02 of 0.05
    expect(driver.generateObject).toHaveBeenCalledTimes(paid);
    await call(); // the reservations are gone, so there is room again

    // what stays is the real cost, not the estimate
    const rows = await db.select().from(usageEvents).where(eq(usageEvents.orgId, "org-par"));
    expect(rows).toHaveLength(paid + 1);
    expect(rows.every((r) => Number(r.costUsd) === costUsd && r.platformBilled && r.inputTokens === 10)).toBe(true);

    vi.mocked(driver.generateObject).mockRejectedValueOnce(new Error("provider down"));
    await expect(call()).rejects.toThrow("provider down");
    expect(await db.select().from(usageEvents).where(eq(usageEvents.orgId, "org-par"))).toHaveLength(paid + 1);
  });

  it("the platform ceiling covers every organization, without showing the totals", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("LLM_PLATFORM_TOTAL_USD", "30");
    const month = new Date("2026-10-10T00:00:00Z");
    const spend = (orgId: string, costUsd: string, platformBilled: boolean) =>
      db.insert(usageEvents).values({ orgId, kind: "llm", costUsd, platformBilled, createdAt: month });
    await db.insert(organization).values({ id: "org-new", name: "N", slug: "org-new" });
    const check = (platformBilled = true) =>
      assertWithinBudget(db, "org-new", { platformBilled, now: month });
    await spend(ORG_A, "18", true);
    await spend(ORG_B, "500", false); // own key: not the platform's money
    await expect(check()).resolves.toBeUndefined();
    await spend(ORG_B, "13", true);
    const error = await check().catch((e) => e);
    expect(error).toBeInstanceOf(PlatformCapError);
    expect(error.message).not.toMatch(/\d/);
    await expect(check(false)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });

  it("only the org's own key is exempt from the platform cap", () => {
    vi.stubEnv("AI_GATEWAY_API_KEY", "test-gateway");
    expect(getModel().platformBilled).toBe(true);
    expect(getModel({ provider: "anthropic", apiKey: "test-own" }).platformBilled).toBe(false);
  });
});
