import { afterEach, describe, expect, it, vi } from "vitest";
import { authBaseUrl, authSecret } from "@/lib/auth";

describe("auth configuration", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("production refuses a missing or short secret", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BETTER_AUTH_SECRETS", "");
    for (const bad of ["", "dev-secret-change-me"]) {
      vi.stubEnv("BETTER_AUTH_SECRET", bad);
      expect(() => authSecret()).toThrow(/BETTER_AUTH_SECRET/);
    }
    vi.stubEnv("BETTER_AUTH_SECRET", "x".repeat(44));
    expect(authSecret()).toHaveLength(44);
  });

  it("versioned secrets are left to better-auth", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BETTER_AUTH_SECRET", "");
    vi.stubEnv("BETTER_AUTH_SECRETS", `2:${"n".repeat(44)},1:old`);
    expect(authSecret()).toBeUndefined();
    // the first one signs the sessions: short means forgeable
    for (const bad of ["2:new,1:" + "o".repeat(44), "1:", "abc"]) {
      vi.stubEnv("BETTER_AUTH_SECRETS", bad);
      expect(() => authSecret()).toThrow(/BETTER_AUTH_SECRETS/);
    }
  });

  it("production needs an https base URL, so session cookies are Secure", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("BETTER_AUTH_URL", "");
    expect(() => authBaseUrl()).toThrow(/BETTER_AUTH_URL/);
    vi.stubEnv("BETTER_AUTH_URL", "http://app.exemplo.com");
    expect(() => authBaseUrl()).toThrow(/https/);
    vi.stubEnv("BETTER_AUTH_URL", "https://app.exemplo.com/");
    expect(authBaseUrl()).toBe("https://app.exemplo.com");
  });
});
