import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb, type Db } from "@/lib/db/client";
import { transcripts } from "@/lib/db/schema";
import { assertCan, scoped, type Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import type { ModelPort } from "@/lib/agent/model";
import { orgModel } from "@/lib/harness/context";
import { scoreCall, type ScoredCall } from "@/lib/sales/scoring";

/** Sales audit pack: store a call transcript and score it (SPIN, MEDDPICC). */

export const transcriptInput = z.object({
  rep: z.string().trim().min(1).max(80),
  title: z.string().trim().max(200).optional(),
  format: z.enum(["vtt", "txt"]),
  // ~2h call; larger uploads should be split
  content: z.string().min(1).max(200_000),
});
export type TranscriptInput = z.infer<typeof transcriptInput>;

export async function scoreTranscript(
  actor: Actor,
  raw: unknown,
  opts: { db?: Db; model?: ModelPort } = {},
): Promise<{ id: string } & ScoredCall> {
  assertCan(actor, "runs:create");
  const input = transcriptInput.parse(raw);
  const db = opts.db ?? (await getDb()).db;
  const model = opts.model ?? (await orgModel(db, actor.orgId));

  const scored = await scoreCall(model, {
    transcript: input.content,
    rep: input.rep,
    db,
    orgId: actor.orgId,
  });
  const [row] = await db
    .insert(transcripts)
    .values({
      orgId: actor.orgId,
      rep: input.rep,
      title: input.title ?? null,
      format: input.format,
      content: input.content,
      metrics: scored.metrics,
      scores: {
        labels: scored.labels,
        spinCounts: scored.spinCounts,
        implicationNeedShare: scored.implicationNeedShare,
        meddpiccScore: scored.meddpiccScore,
        gaps: scored.gaps,
        injectionSignals: scored.injectionSignals,
        needsReview: scored.needsReview,
        questionsTruncated: scored.questionsTruncated,
      },
    })
    .returning({ id: transcripts.id });
  await audit(db, actor, "sales.transcript.scored", row.id, {
    meddpiccScore: scored.meddpiccScore,
    needsReview: scored.needsReview,
  });
  return { id: row.id, ...scored };
}

/** Scores without the transcript text (content stays in the table only). */
export async function listTranscriptScores(actor: Actor, opts: { db?: Db } = {}) {
  assertCan(actor, "read");
  const db = opts.db ?? (await getDb()).db;
  const rows = await db
    .select({
      id: transcripts.id,
      orgId: transcripts.orgId,
      rep: transcripts.rep,
      title: transcripts.title,
      metrics: transcripts.metrics,
      scores: transcripts.scores,
      createdAt: transcripts.createdAt,
    })
    .from(transcripts)
    .where(eq(transcripts.orgId, actor.orgId))
    .orderBy(desc(transcripts.createdAt));
  rows.forEach((r) => scoped(actor, r.orgId));
  return rows;
}

export async function deleteTranscript(actor: Actor, id: string, opts: { db?: Db } = {}) {
  assertCan(actor, "runs:create");
  const db = opts.db ?? (await getDb()).db;
  const deleted = await db
    .delete(transcripts)
    .where(and(eq(transcripts.id, id), eq(transcripts.orgId, actor.orgId)))
    .returning({ id: transcripts.id });
  if (deleted.length) await audit(db, actor, "sales.transcript.deleted", id);
  return deleted.length > 0;
}
