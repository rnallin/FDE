import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { encrypt, decrypt } from "@/lib/governance/crypto";

describe("crypto", () => {
  const KEY = Buffer.alloc(32, 7).toString("base64");
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = KEY;
  });
  afterEach(() => {
    delete process.env.ENCRYPTION_KEY;
  });

  it("round-trips", () => {
    const secret = "postgres://user:pass@host/db";
    const enc = encrypt(secret);
    expect(enc.startsWith("v1:")).toBe(true);
    expect(decrypt(enc)).toBe(secret);
  });

  it("tampering fails", () => {
    const enc = encrypt("hello");
    const parts = enc.split(":");
    parts[3] = Buffer.from("tampered").toString("base64");
    expect(() => decrypt(parts.join(":"))).toThrow();
  });

  it("production without key throws", () => {
    delete process.env.ENCRYPTION_KEY;
    const env = process.env as Record<string, string | undefined>;
    const prev = env.NODE_ENV;
    env.NODE_ENV = "production";
    expect(() => encrypt("x")).toThrow(/ENCRYPTION_KEY/);
    env.NODE_ENV = prev;
  });
});
