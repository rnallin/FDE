import type { ConnectorSnapshot } from "@/lib/connectors/types";
import type { HarnessContext } from "./types";

/** Upper bound on rows read per dataset in a run (cost and memory guard). */
export const MAX_DATASET_ROWS = 10_000;

/**
 * Rows of the first snapshot dataset whose columns match, read through the
 * connector's `list_<dataset>` read tool (falls back to the snapshot sample).
 */
export async function loadDatasetRows(
  ctx: Pick<HarnessContext, "connectors">,
  snapshot: ConnectorSnapshot | undefined,
  matches: (columns: string[]) => boolean,
): Promise<Record<string, unknown>[]> {
  const ds = snapshot?.datasets.find((d) => matches(d.columns));
  if (!ds) return [];
  for (const connector of ctx.connectors) {
    const tools = await connector.listTools();
    const tool = tools.find(
      (t) => t.kind === "read" && t.name === `list_${ds.key}`,
    );
    if (tool) {
      const rows = await connector.callTool(tool.name, {});
      if (Array.isArray(rows)) {
        return (rows as Record<string, unknown>[]).slice(0, MAX_DATASET_ROWS);
      }
    }
  }
  return ds.sample.slice(0, MAX_DATASET_ROWS);
}
