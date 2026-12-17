import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { organization } from "better-auth/plugins";
import { getDb, type Db } from "./db/client";

function createAuth(db: Db) {
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg" }),
    emailAndPassword: { enabled: true },
    plugins: [organization()],
    secret: process.env.BETTER_AUTH_SECRET || "dev-secret-change-me",
    baseURL: process.env.BETTER_AUTH_URL || "http://localhost:3000",
  });
}

export type Auth = ReturnType<typeof createAuth>;

let cached: Promise<Auth> | null = null;

export function getAuth(): Promise<Auth> {
  cached ??= getDb().then(({ db }) => createAuth(db));
  return cached;
}
