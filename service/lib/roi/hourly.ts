import { and, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { briefings, orgSettings } from "@/lib/db/schema";

/**
 * Median admission salary of an accountant in 2025 (Novo CAGED, R$ 4.120), plus
 * 80% payroll charges, over 160 h a month. Same figure and premises as the
 * public report (content/research). Charges and hours are assumptions.
 */
export const DEFAULT_HOURLY_BRL = 46.35;
export const DEFAULT_HOURLY_SOURCE =
  "salário de admissão mediano de contador em 2025 (Novo CAGED, R$ 4.120) × 1,8 de encargos ÷ 160 h. Encargos e horas são premissas. Confirme com a folha";

export interface HourlyCost {
  valueBrl: number;
  /** Where the number came from (AGENTS.md rule 5). */
  source: string;
  /** True when no client figure exists and the platform default was used. */
  isDefault: boolean;
}

/**
 * Org setting → briefing answer → default, with the source recorded. Without a
 * briefing id it reads the org's latest briefing.
 */
export async function resolveHourlyCost(
  db: Db,
  orgId: string,
  briefingId?: string,
): Promise<HourlyCost> {
  const [settings] = await db
    .select({ hourlyCostBrl: orgSettings.hourlyCostBrl })
    .from(orgSettings)
    .where(eq(orgSettings.orgId, orgId))
    .limit(1);
  const fromSettings = Number(settings?.hourlyCostBrl);
  if (fromSettings > 0) {
    return { valueBrl: fromSettings, source: "configuração da organização", isDefault: false };
  }
  const own = eq(briefings.orgId, orgId);
  const [briefing] = await db
    .select({ answers: briefings.answers })
    .from(briefings)
    .where(briefingId ? and(eq(briefings.id, briefingId), own) : own)
    .orderBy(desc(briefings.createdAt))
    .limit(1);
  const fromBriefing = Number(
    (briefing?.answers as Record<string, unknown> | null)?.hourlyCostBrl,
  );
  if (fromBriefing > 0) {
    return { valueBrl: fromBriefing, source: "resposta do briefing", isDefault: false };
  }
  return {
    valueBrl: DEFAULT_HOURLY_BRL,
    source: DEFAULT_HOURLY_SOURCE,
    isDefault: true,
  };
}
