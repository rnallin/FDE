import { decrypt } from "@/lib/governance/crypto";
import type { connectors } from "@/lib/db/schema";
import type {
  Connector,
  ConnectorSnapshot,
} from "./types";
import { createDemoConnector } from "./demo";
import { createCsvConnector, type CsvConnectorConfig } from "./csv";
import { createPostgresConnector, type PgConnectorConfig } from "./postgres";
import { createOpenApiConnector, type OpenApiConnectorConfig } from "./openapi";
import { createMcpConnector, type McpConnectorConfig } from "./mcpClient";

type ConnectorRow = typeof connectors.$inferSelect;

export async function loadConnector(row: ConnectorRow): Promise<Connector> {
  const mode = row.mode;
  const config = JSON.parse(decrypt(row.configEncrypted)) as Record<
    string,
    unknown
  >;
  switch (row.type) {
    case "demo":
      return createDemoConnector(
        row.id,
        mode,
        (config.seedDir as string | undefined) ?? undefined,
      );
    case "csv":
      return createCsvConnector(
        row.id,
        config as unknown as CsvConnectorConfig,
        mode,
      );
    case "postgres":
      return createPostgresConnector(
        row.id,
        config as unknown as PgConnectorConfig,
      );
    case "openapi":
      return createOpenApiConnector(
        row.id,
        config as unknown as OpenApiConnectorConfig,
      );
    case "mcp":
      return createMcpConnector(
        row.id,
        config as unknown as McpConnectorConfig,
      );
    default:
      throw new Error(`unknown connector type ${row.type}`);
  }
}

export function mergeSnapshots(
  snaps: ConnectorSnapshot[],
): ConnectorSnapshot {
  const out: ConnectorSnapshot = {
    systems: [],
    processes: [],
    datasets: [],
    roles: [],
  };
  const seen = (arr: Array<{ key: string }>) => new Set(arr.map((x) => x.key));
  for (const snap of snaps) {
    for (const field of ["systems", "processes", "datasets", "roles"] as const) {
      const keys = seen(out[field]);
      for (const item of snap[field]) {
        if (!keys.has(item.key)) {
          (out[field] as Array<{ key: string }>).push(item);
          keys.add(item.key);
        }
      }
    }
  }
  return out;
}
