import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import type { Db } from "@/lib/db/client";
import { benchmarks } from "@/lib/db/schema";

/**
 * Public market benchmarks from the State of Work research (research/out/*.json).
 * Contract: .claude/skills/public-data-ingest/SKILL.md. Market data, not tenant
 * data, so there is no org scope; every row keeps its sources.
 */

const num = z.number().finite().nullable().optional();

const benchmarkSchema = z
  .object({
    indicatorId: z.string().min(1).max(100),
    sector: z.string().min(1).max(100).default("all"),
    sizeBand: z.string().min(1).max(50).default("all"),
    year: z.number().int().min(1990).max(2100),
    p25: num,
    p50: num,
    p75: num,
    n: z.number().int().nonnegative().nullable().optional(),
    unit: z.string().max(20).optional(),
  })
  .refine(
    (b) =>
      b.p25 == null ||
      b.p50 == null ||
      b.p75 == null ||
      (b.p25 <= b.p50 && b.p50 <= b.p75),
    { message: "quartiles must satisfy p25 <= p50 <= p75" },
  );

// every public source keeps its license (AGENTS.md rule 10)
const sourceSchema = z
  .object({
    id: z.string().min(1),
    title: z.string().optional(),
    url: z.string().url().optional(),
    license: z.string().min(1),
  })
  .passthrough();

export const stateOfWorkSchema = z
  .object({
    id: z.string().min(1),
    vertical: z.string().min(1),
    sources: z.array(sourceSchema).min(1),
    benchmarks: z.array(benchmarkSchema),
  })
  .passthrough();

export type StateOfWorkDoc = z.infer<typeof stateOfWorkSchema>;

/** The research contract may use the report wording; the code uses AGENTS.md values. */
export function normalizeBucket(
  bucket: string,
): "delete" | "plain_code" | "agent" | "human" {
  const b = bucket.trim().toLowerCase();
  if (b === "eliminate" || b === "eliminar" || b === "delete") return "delete";
  if (b === "code" || b === "código" || b === "codigo" || b === "plain_code")
    return "plain_code";
  if (b === "agent" || b === "agente") return "agent";
  if (b === "human" || b === "humano") return "human";
  throw new Error(`unknown bucket '${bucket}'`);
}

const toNumeric = (v: number | null | undefined) =>
  v === null || v === undefined ? null : String(v);

/** Upserts every benchmark row of a State of Work JSON. Returns rows written. */
export async function importStateOfWork(db: Db, raw: unknown): Promise<number> {
  const doc = stateOfWorkSchema.parse(raw);
  // all rows or none
  await db.transaction(async (tx) => {
    for (const b of doc.benchmarks) {
      const values = {
        vertical: doc.vertical,
        indicatorId: b.indicatorId,
        sector: b.sector,
        sizeBand: b.sizeBand,
        year: b.year,
        p25: toNumeric(b.p25),
        p50: toNumeric(b.p50),
        p75: toNumeric(b.p75),
        n: b.n ?? null,
        unit: b.unit ?? null,
        reportId: doc.id,
        sources: doc.sources,
      };
      await tx
        .insert(benchmarks)
        .values(values)
        .onConflictDoUpdate({
          target: [
            benchmarks.vertical,
            benchmarks.indicatorId,
            benchmarks.sector,
            benchmarks.sizeBand,
            benchmarks.year,
          ],
          set: { ...values, importedAt: sql`now()` },
        });
    }
  });
  return doc.benchmarks.length;
}

export interface BenchmarkRef {
  year: number;
  p25: number | null;
  p50: number | null;
  p75: number | null;
  n: number | null;
  reportId: string;
}

/** Latest benchmark for an indicator (all sectors / sizes unless given). */
export async function findBenchmark(
  db: Db,
  vertical: string,
  indicatorId: string,
  opts: { sector?: string; sizeBand?: string } = {},
): Promise<BenchmarkRef | null> {
  const [row] = await db
    .select()
    .from(benchmarks)
    .where(
      and(
        eq(benchmarks.vertical, vertical),
        eq(benchmarks.indicatorId, indicatorId),
        eq(benchmarks.sector, opts.sector ?? "all"),
        eq(benchmarks.sizeBand, opts.sizeBand ?? "all"),
      ),
    )
    .orderBy(desc(benchmarks.year))
    .limit(1);
  if (!row) return null;
  const n = (v: string | null) => (v === null ? null : Number(v));
  return {
    year: row.year,
    p25: n(row.p25),
    p50: n(row.p50),
    p75: n(row.p75),
    n: row.n,
    reportId: row.reportId,
  };
}

export type BenchmarkPosition =
  | "quartil_superior"
  | "acima_da_mediana"
  | "abaixo_da_mediana"
  | "quartil_inferior";

/** Where a value sits against the market quartiles, "superior" meaning better. */
export function benchmarkPosition(
  value: number,
  b: Pick<BenchmarkRef, "p25" | "p50" | "p75">,
  higherIsBetter: boolean,
): BenchmarkPosition | null {
  if (b.p25 === null || b.p50 === null || b.p75 === null) return null;
  const [good, bad] = higherIsBetter ? [b.p75, b.p25] : [b.p25, b.p75];
  const better = (x: number, y: number) => (higherIsBetter ? x >= y : x <= y);
  if (better(value, good)) return "quartil_superior";
  if (better(value, b.p50)) return "acima_da_mediana";
  if (better(value, bad)) return "abaixo_da_mediana";
  return "quartil_inferior";
}

/** Public benchmarks for a vertical (market data: readable by any authenticated actor). */
export async function listBenchmarks(
  db: Db,
  vertical: string,
  indicatorId?: string,
) {
  const where = indicatorId
    ? and(
        eq(benchmarks.vertical, vertical),
        eq(benchmarks.indicatorId, indicatorId),
      )
    : eq(benchmarks.vertical, vertical);
  const rows = await db
    .select()
    .from(benchmarks)
    .where(where)
    .orderBy(benchmarks.indicatorId, desc(benchmarks.year))
    .limit(500);
  const n = (v: string | null) => (v === null ? null : Number(v));
  return rows.map((r) => ({
    indicatorId: r.indicatorId,
    sector: r.sector,
    sizeBand: r.sizeBand,
    year: r.year,
    p25: n(r.p25),
    p50: n(r.p50),
    p75: n(r.p75),
    n: r.n,
    unit: r.unit,
    reportId: r.reportId,
    sources: r.sources,
  }));
}
