import { automations } from "@/lib/automations";
import { PACK_MEASURES } from "@/lib/audit/measure";
import { AUDIT_PACKS } from "@/lib/packs";
import { loadDatasetRows } from "@/lib/harness/datasets";
import type { ConnectorSnapshot } from "@/lib/connectors/types";
import type { HarnessContext } from "@/lib/harness/types";

export interface PackValues {
  values: Record<string, number>;
  sampleSize: number;
}

/**
 * Pack indicators computed in code from the client's own data. Shared by the
 * diagnose node (baseline) and the daily KPI check, so both use one formula.
 */
export async function measurePacks(
  ctx: Pick<HarnessContext, "connectors">,
  snapshot: ConnectorSnapshot,
): Promise<Map<string, PackValues>> {
  const out = new Map<string, PackValues>();
  for (const pack of AUDIT_PACKS) {
    const m = PACK_MEASURES[pack.key];
    const matches = m && automations[m.automationKey]?.labels?.matches;
    if (!m || !matches) continue;
    const rows = await loadDatasetRows(ctx, snapshot, matches);
    if (rows.length) out.set(pack.key, m.measure(rows));
  }
  return out;
}
