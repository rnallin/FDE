import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { getDb, type Db } from "./db/client";
import { assertSecureUrl } from "./governance/tls";

/**
 * Versioned secrets (BETTER_AUTH_SECRETS=2:new,1:old) are read by better-auth
 * itself, which only warns about a short one. The first signs the sessions.
 */
export function authSecret(): string | undefined {
  const versioned = process.env.BETTER_AUTH_SECRETS;
  const single = process.env.BETTER_AUTH_SECRET || undefined;
  const signing = versioned ? versioned.split(",")[0].replace(/^[^:]*:/, "").trim() : single;
  if (process.env.NODE_ENV === "production" && (signing?.length ?? 0) < 32) {
    const name = versioned ? "BETTER_AUTH_SECRETS" : "BETTER_AUTH_SECRET";
    throw new Error(`${name} needs 32 characters or more in production (openssl rand -base64 32)`);
  }
  return versioned ? single : (single ?? "dev-secret-change-me");
}

/** Session cookies only get the Secure flag when the base URL is https. */
export function authBaseUrl(): string {
  if (process.env.NODE_ENV !== "production") return process.env.BETTER_AUTH_URL || "http://localhost:3000";
  if (!process.env.BETTER_AUTH_URL) throw new Error("BETTER_AUTH_URL is required in production");
  return assertSecureUrl(process.env.BETTER_AUTH_URL).origin;
}

function createAuth(db: Db) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg" }),
    emailAndPassword: { enabled: true },
    // the platform pays up to a cap per organization: one account cannot open many
    plugins: [organization({ organizationLimit: 10 })],
    secret: authSecret(),
    baseURL: authBaseUrl(),
  });
}

export type Auth = ReturnType<typeof createAuth>;

let cached: Promise<Auth> | null = null;

export function getAuth(): Promise<Auth> {
  cached ??= getDb().then(({ db }) => createAuth(db));
  return cached;
}
