import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { briefings } from "@/lib/db/schema";
import type { Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";

export async function saveBriefing(
  actor: Actor,
  args: {
    companyName: string;
    industry?: string;
    headcount?: number;
    pains?: string;
    goals?: string;
    answers?: Record<string, unknown>;
  },
) {
  const { db } = await getDb();
  const [row] = await db
    .insert(briefings)
    .values({
      orgId: actor.orgId,
      companyName: args.companyName,
      industry: args.industry,
      headcount: args.headcount,
      pains: args.pains,
      goals: args.goals,
      answers: (args.answers ?? null) as object,
      createdBy: actor.id,
    })
    .returning();
  await audit(db, actor, "briefing.saved", row.id);
  return row;
}

export async function latestBriefing(actor: Actor) {
  const { db } = await getDb();
  const [row] = await db
    .select()
    .from(briefings)
    .where(eq(briefings.orgId, actor.orgId))
    .orderBy(desc(briefings.createdAt))
    .limit(1);
  return row ?? null;
}
