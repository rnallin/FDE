import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import { migrate as migratePg } from "drizzle-orm/postgres-js/migrator";
import type { PgDatabase } from "drizzle-orm/pg-core";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core/session";
import postgres from "postgres";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export interface DbHandle {
  db: Db;
  kind: "pglite" | "postgres";
  close(): Promise<void>;
}

export const MIGRATIONS_FOLDER = path.join(
  process.cwd(),
  "lib/db/migrations",
);

export async function createDb(
  url: string | undefined = process.env.DATABASE_URL,
  opts: { migrate?: boolean } = {},
): Promise<DbHandle> {
  if (url && !url.startsWith("pglite")) {
    const pooled =
      url.includes("pooler.supabase.com") || url.includes("pgbouncer=true");
    const sql = postgres(url, { prepare: !pooled });
    const db = drizzlePg(sql, { schema });
    if (opts.migrate) await migratePg(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return { db, kind: "postgres", close: () => sql.end() };
  }
  const dir = !url
    ? path.join(process.cwd(), ".data/pglite")
    : url.replace(/^pglite:/, "");
  if (dir !== "memory") fs.mkdirSync(dir, { recursive: true });
  const client = dir === "memory" ? new PGlite() : new PGlite(dir);
  const db = drizzlePglite(client, { schema });
  if (opts.migrate) await migratePglite(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db, kind: "pglite", close: () => client.close() };
}

let cached: Promise<DbHandle> | null = null;

export function getDb(): Promise<DbHandle> {
  const url = process.env.DATABASE_URL;
  // Auto-migrate only for embedded PGlite (dev/test). Postgres migrations run
  // explicitly via `npm run db:migrate` (part of the deploy build command).
  const isPglite = !url || url.startsWith("pglite");
  cached ??= createDb(undefined, { migrate: isPglite });
  return cached;
}
