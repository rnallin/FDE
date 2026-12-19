import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ALGORITHMS, decrypt, encrypt } from "@/lib/governance/crypto";
import { CHECKED_AT, SUPPLIERS } from "@/lib/governance/crypto-inventory";
import { reencryptAll } from "@/lib/governance/rotation";
import { createDb } from "@/lib/db/client";
import { auditLog, connectors, monitors, organization, orgSettings } from "@/lib/db/schema";

const ROOT = path.resolve(__dirname, "..");
const DOC = readFileSync(path.join(ROOT, "../docs/security/crypto-inventory.md"), "utf8");

const sources = ["lib", "app", "scripts", "db", "components"].flatMap((dir) =>
  readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .filter((f) => /\.tsx?$/.test(f))
    .map((f) => ({ file: path.join(dir, f), code: readFileSync(path.join(ROOT, dir, f), "utf8") })),
);
const filesWith = (re: RegExp) => sources.filter((s) => re.test(s.code)).map((s) => s.file).sort();

describe("crypto inventory", () => {
  it("algorithms are chosen in one module only", () => {
    expect(
      filesWith(/\b(createHash|createHmac|create(De)?[cC]ipheriv|createSign|createVerify|generateKeyPair|pbkdf2|scrypt|hkdf|subtle)/),
    ).toEqual(["lib/governance/crypto.ts"]);
  });

  it("nothing weakens TLS", () => {
    expect(
      filesWith(/rejectUnauthorized:\s*false|NODE_TLS_REJECT_UNAUTHORIZED["'\]]*\s*=[^=]\s*["'0]|sslmode=(disable|allow|prefer)|TLSv1(\.[012])?["']/),
    ).toEqual([]);
  });

  it("connectors reach customer systems only through the TLS module", () => {
    expect(filesWith(/(?<![\w.])fetch\(/).filter((f) => f.startsWith("lib/connectors"))).toEqual([]);
    expect(filesWith(/\bpostgres\([^)]/).every((f) => /client\.ts|connectors\/postgres\.ts/.test(f))).toBe(true);
  });

  it("connection strings never become the name of a system", () => {
    expect(filesWith(/name:\s*(config\.\w*[uU]rl|baseUrl)/)).toEqual([]);
  });

  it("the document covers every algorithm and supplier, with the same verdict and date", () => {
    for (const algorithm of ALGORITHMS) expect(DOC).toContain(algorithm);
    expect(DOC).toContain(CHECKED_AT);
    for (const s of SUPPLIERS) {
      const row = DOC.split("\n").find((l) => l.startsWith("|") && l.includes(`\`${s.host}\``));
      expect(row, s.host).toBeDefined();
      expect(row, s.host).toContain(s.hybrid ? "| Aceita |" : "| **Não aceita** |");
    }
  });
});

describe("key rotation", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reports first, then rewrites every stored credential and keeps the values", async () => {
    const key = (n: number) => Buffer.alloc(32, n).toString("base64");
    vi.stubEnv("ENCRYPTION_KEY", key(3));
    const { db, close } = await createDb("pglite:memory", { migrate: true });
    await db.insert(organization).values({ id: "o1", name: "A", slug: "a", createdAt: new Date() });
    await db.insert(connectors).values({ orgId: "o1", type: "postgres", name: "erp", configEncrypted: encrypt('{"url":"u"}') });
    await db.insert(orgSettings).values({ orgId: "o1", modelKeyEncrypted: encrypt("sk-test") });
    await db.insert(monitors).values({ orgId: "o1", slackWebhookEncrypted: encrypt("hook") });

    vi.stubEnv("ENCRYPTION_KEYS", `2:${key(4)}`);
    expect(await reencryptAll(db, { apply: false })).toEqual({ checked: 3, outdated: 3, updated: 0, unreadable: [] });
    expect((await db.select().from(connectors))[0].configEncrypted).toMatch(/^v2:aes-256-gcm:1:/);
    expect(await reencryptAll(db, { apply: true })).toEqual({ checked: 3, outdated: 3, updated: 3, unreadable: [] });

    vi.stubEnv("ENCRYPTION_KEY", ""); // the old key is gone
    const [c] = await db.select().from(connectors);
    const [s] = await db.select().from(orgSettings);
    const [m] = await db.select().from(monitors);
    expect([c.configEncrypted, s.modelKeyEncrypted!, m.slackWebhookEncrypted!].map(decrypt)).toEqual([
      '{"url":"u"}', "sk-test", "hook",
    ]);
    expect((await reencryptAll(db, { apply: true })).outdated).toBe(0);

    const trail = JSON.stringify(await db.select().from(auditLog));
    expect(trail).toContain("credential.reencrypted");
    expect(trail).not.toContain("sk-test");

    // an edit made while it runs is kept, and not counted as rewritten
    vi.stubEnv("ENCRYPTION_KEYS", `3:${key(5)},2:${key(4)}`);
    const racing = new Proxy(db, {
      get: (t, k) =>
        k === "update"
          ? () => ({ set: () => ({ where: () => ({ returning: async () => [] }) }) })
          : Reflect.get(t, k),
    });
    expect(await reencryptAll(racing, { apply: true })).toMatchObject({ outdated: 3, updated: 0 });

    // a row written with a lost key is reported, never dropped
    vi.stubEnv("ENCRYPTION_KEYS", `3:${key(5)}`);
    const lost = await reencryptAll(db, { apply: true });
    expect(lost).toMatchObject({ outdated: 3, updated: 0 });
    expect(lost.unreadable).toHaveLength(3);
    await close();
  });
});
