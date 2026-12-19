import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("getDb", () => {
  it("keeps one handle when the module is evaluated again (next dev)", async () => {
    vi.stubEnv("DATABASE_URL", "pglite:memory");
    const first = await (await import("@/lib/db/client")).getDb();
    vi.resetModules();
    const second = await (await import("@/lib/db/client")).getDb();
    expect(second).toBe(first);
    await first.close();
  });

  it("production refuses the embedded database, which the host would erase", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { createDb } = await import("@/lib/db/client");
    await expect(createDb("")).rejects.toThrow(/DATABASE_URL/);
    await expect(createDb("pglite:memory")).rejects.toThrow(/DATABASE_URL/);
  });
});
