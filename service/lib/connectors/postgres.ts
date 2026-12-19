import postgres from "postgres";
import { z } from "zod";
import { endpointLabel, postgresTls } from "@/lib/governance/tls";
import type { Connector, ConnectorSnapshot, ToolDef } from "./types";

export interface PgConnectorConfig {
  url: string;
  schema?: string;
  /** PEM of the customer's private CA, when the certificate is not public. */
  caCert?: string;
}

const READONLY_RE = /^\s*(select|with)\b/i;
const FORBIDDEN_RE =
  /\b(insert|update|delete|drop|alter|create|truncate|grant|revoke|copy|call|execute|set|begin|commit|rollback)\b/i;

export function isReadOnlyQuery(sql: string): boolean {
  const trimmed = sql.trim().replace(/;+\s*$/, "");
  if (!READONLY_RE.test(trimmed)) return false;
  const scrubbed = trimmed.replace(/'[^']*'/g, "''").replace(/"[^"]*"/g, '""');
  if (FORBIDDEN_RE.test(scrubbed)) return false;
  if (trimmed.includes(";")) return false;
  return true;
}

async function readonly<T>(sql: postgres.Sql, fn: () => Promise<T>): Promise<T> {
  return sql.begin(async (tx) => {
    await tx`set transaction read only`;
    return fn();
  }) as Promise<T>;
}

export function createPostgresConnector(
  id: string,
  config: PgConnectorConfig,
): Connector {
  const sql = postgres(config.url, { max: 2, ssl: postgresTls(config.url, config.caCert) });
  const schema = config.schema ?? "public";

  const tools: ToolDef[] = [
    {
      name: "query_readonly",
      description: "Run a read-only SELECT/WITH query",
      kind: "read",
      inputSchema: z.object({ sql: z.string() }),
    },
  ];

  return {
    id,
    type: "postgres",
    mode: "read",
    async snapshot(): Promise<ConnectorSnapshot> {
      const tables = await readonly(sql, () => sql`
        select table_name from information_schema.tables
        where table_schema = ${schema} and table_type = 'BASE TABLE'
        order by table_name`);
      const datasets = [];
      for (const { table_name } of tables) {
        const cols = await readonly(sql, () => sql`
          select column_name from information_schema.columns
          where table_schema = ${schema} and table_name = ${table_name}
          order by ordinal_position`);
        const [countRow] = await readonly(
          sql,
          () => sql`select count(*)::int as n from ${sql(schema)}.${sql(table_name)}`,
        );
        const sample = await readonly(
          sql,
          () => sql`select * from ${sql(schema)}.${sql(table_name)} limit 5`,
        );
        datasets.push({
          key: table_name,
          name: table_name,
          system: "postgres",
          columns: cols.map((c) => c.column_name as string),
          rowCount: countRow?.n ?? 0,
          sample: sample as Record<string, unknown>[],
        });
      }
      return {
        systems: [{ key: "postgres", name: endpointLabel(config.url, "postgres"), kind: "database" }],
        processes: [],
        datasets,
        roles: [],
      };
    },
    listTools: () => Promise.resolve(tools),
    callTool: async (name, args) => {
      if (name !== "query_readonly") throw new Error(`unknown tool ${name}`);
      const { sql: query } = args as { sql: string };
      if (!isReadOnlyQuery(query)) {
        throw new Error("only SELECT/WITH read-only queries are allowed");
      }
      return readonly(sql, () => sql.unsafe(query));
    },
  };
}
