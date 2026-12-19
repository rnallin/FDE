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
import { appDatabaseTls } from "@/lib/governance/tls";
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
    const sql = postgres(url, { prepare: !pooled, ssl: appDatabaseTls(url) });
    const db = drizzlePg(sql, { schema });
    if (opts.migrate) await migratePg(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return { db, kind: "postgres", close: () => sql.end() };
  }
  if (process.env.NODE_ENV === "production") {
    // the embedded database lives on a disk that the host erases
    throw new Error("DATABASE_URL must point to Postgres in production");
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

// One handle per process and URL. It lives on globalThis because `next dev`
// re-evaluates this module for every compiled route: a module-level variable
// would open several PGlite engines over the same folder, each serving its own
// stale view (and PGlite supports a single process only).
const globalForDb = globalThis as typeof globalThis & {
  __forwardDb?: Map<string, Promise<DbHandle>>;
};

export function getDb(): Promise<DbHandle> {
  const url = process.env.DATABASE_URL;
  // Auto-migrate only for embedded PGlite (dev/test). Postgres migrations run
  // explicitly via `npm run db:migrate` (part of the deploy build command).
  const isPglite = !url || url.startsWith("pglite");
  const handles = (globalForDb.__forwardDb ??= new Map());
  const key = url ?? "";
  let handle = handles.get(key);
  if (!handle) {
    handle = createDb(undefined, { migrate: isPglite });
    handles.set(key, handle);
    // a failed connection must not be cached for the life of the process
    handle.catch(() => handles.delete(key));
  }
  return handle;
}
