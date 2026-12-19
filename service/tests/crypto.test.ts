import crypto from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  decrypt,
  encrypt,
  isOutdated,
  keyedHash,
  safeEqual,
  sha256,
} from "@/lib/governance/crypto";

const key = (n: number) => Buffer.alloc(32, n).toString("base64");
const SECRET = "postgres://user:pass@host/db";

/** Format written before key ids existed. */
function encryptV1(plain: string, keyB64: string): string {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", Buffer.from(keyB64, "base64"), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["v1", ...[iv, c.getAuthTag(), ct].map((b) => b.toString("base64"))].join(":");
}

describe("crypto", () => {
  beforeEach(() => vi.stubEnv("ENCRYPTION_KEY", key(7)));
  afterEach(() => vi.unstubAllEnvs());

  it("round-trips and records algorithm and key id", () => {
    const enc = encrypt(SECRET);
    expect(enc).toMatch(/^v2:aes-256-gcm:1:/);
    expect(decrypt(enc)).toBe(SECRET);
  });

  it("rejects a tampered ciphertext, tag or header", () => {
    const fields = encrypt("hello").split(":");
    const swap = (i: number, v: string) => fields.map((f, j) => (j === i ? v : f)).join(":");
    const b64 = (s: string) => Buffer.from(s).toString("base64");
    expect(() => decrypt(swap(5, b64("tampered")))).toThrow();
    expect(() => decrypt(swap(4, b64("sixteen-bytes-ok")))).toThrow();
    expect(() => decrypt(swap(4, b64("shrt")))).toThrow(); // truncated tags are refused
    expect(() => decrypt(swap(1, "chacha20-poly1305"))).toThrow();
    expect(() => decrypt(swap(1, "aes-128-ecb"))).toThrow(/invalid/);
    expect(() => decrypt("plain text")).toThrow(/invalid/);
  });

  it("the header is authenticated: a payload cannot be relabeled to another key id", () => {
    vi.stubEnv("ENCRYPTION_KEYS", `2:${key(7)}`); // same key under two ids
    const enc = encrypt(SECRET);
    expect(enc).toMatch(/^v2:aes-256-gcm:2:/);
    expect(() => decrypt(enc.replace(":2:", ":1:"))).toThrow();
  });

  it("changes the algorithm by configuration and still reads the old payloads", () => {
    const aes = encrypt(SECRET);
    vi.stubEnv("ENCRYPTION_ALGORITHM", "chacha20-poly1305");
    const chacha = encrypt(SECRET);
    expect(chacha).toMatch(/^v2:chacha20-poly1305:1:/);
    expect([aes, chacha].map(decrypt)).toEqual([SECRET, SECRET]);
    expect([aes, chacha].map(isOutdated)).toEqual([true, false]);
    vi.stubEnv("ENCRYPTION_ALGORITHM", "des");
    expect(() => encrypt("x")).toThrow(/ENCRYPTION_ALGORITHM/);
  });

  it("rotates: new key writes, old key still reads until it is removed", () => {
    const v1 = encryptV1(SECRET, key(7));
    const old = encrypt(SECRET);
    vi.stubEnv("ENCRYPTION_KEYS", `2:${key(8)}`);
    const fresh = encrypt(SECRET);
    expect(fresh).toMatch(/^v2:aes-256-gcm:2:/);
    expect([v1, old, fresh].map(decrypt)).toEqual([SECRET, SECRET, SECRET]);
    expect([v1, old, fresh].map(isOutdated)).toEqual([true, true, false]);

    vi.stubEnv("ENCRYPTION_KEY", "");
    expect(decrypt(fresh)).toBe(SECRET);
    expect(() => decrypt(old)).toThrow(/id 1/);
    expect(() => decrypt(v1)).toThrow(/no known key/);
  });

  it("refuses malformed or ambiguous key configuration", () => {
    for (const bad of [key(8), `a:${key(8)}`, "2:c2hvcnQ=", `2:${key(8)},2:${key(9)}`, `1:${key(8)}`]) {
      vi.stubEnv("ENCRYPTION_KEYS", bad);
      expect(() => encrypt("x"), bad).toThrow();
    }
  });

  it("production without key throws", () => {
    vi.stubEnv("ENCRYPTION_KEY", "");
    vi.stubEnv("NODE_ENV", "production");
    expect(() => encrypt("x")).toThrow(/ENCRYPTION_KEY/);
  });

  it("keyed hashes depend on the key and the purpose, unlike a plain hash", () => {
    const ip = "200.160.2.3";
    const a = keyedHash("lead-ip", ip);
    expect(a).toBe(keyedHash("lead-ip", ip));
    expect(a).not.toBe(sha256(ip));
    expect(a).not.toBe(keyedHash("other", ip));
    vi.stubEnv("ENCRYPTION_KEY", key(9));
    expect(a).not.toBe(keyedHash("lead-ip", ip));
  });

  it("compares secrets of any length", () => {
    expect(safeEqual("Bearer abc", "Bearer abc")).toBe(true);
    expect(safeEqual("Bearer abc", "Bearer abd")).toBe(false);
    expect(safeEqual("", "Bearer abc")).toBe(false);
  });
});
