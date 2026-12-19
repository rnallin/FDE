import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

/**
 * Public State of Work reports shown on the site.
 * `content/research/*.json` is written by `npm run research:sync` from
 * `research/out/`. Every number comes from there: pages only format them.
 */
const scenario = <T extends z.ZodTypeAny>(v: T) =>
  z.object({ conservative: v, base: v, optimistic: v });

const point = z.object({
  year: z.number().int(),
  p25: z.number(),
  p50: z.number(),
  p75: z.number(),
  n: z.number().int(),
});

const indicator = z.object({
  id: z.string(),
  name: z.string(),
  unit: z.string(),
  formula: z.string(),
  series: z.array(point).min(2),
});

const typicalCompany = z.object({
  costBrl: scenario(z.number()),
  multiple: scenario(z.number()),
  payingShare: scenario(z.number().min(0).max(1)),
  n: z.number().int(),
});

const problem = z.object({
  rank: z.number().int(),
  id: z.string(),
  title: z.string(),
  summary: z.string(),
  indicators: z.array(indicator).min(1),
  costBrl: scenario(z.number()),
  costMethod: z.string(),
  typicalCompany: typicalCompany.optional(),
  // AGENTS.md rule 5: no R$ without assumptions and a source
  assumptions: z
    .array(
      z.object({
        id: z.string(),
        text: z.string(),
        value: z.number(),
        unit: z.enum(["fração", "%", "R$", "R$/mês", "R$/h", "h", "h/mês", "quantil", "docs/ano"]),
        source: z.string().min(1),
      }),
    )
    .min(1),
  agentSolution: z.object({
    bucket: z.enum(["delete", "plain_code", "agent", "human"]),
    description: z.string(),
    skills: z.array(z.string()),
  }),
  roi: scenario(
    z.object({
      multiple: z.number(),
      /** Theoretical floor: full benefit from the first month. */
      paybackMonths: z.number().nullable(),
      paybackRampMonths: z.number().nullable(),
    }),
  ),
  /** How many companies were compared with each kind of peer group. */
  peerGroups: z.object({
    sectorAndSize: z.number().int(),
    sector: z.number().int(),
    size: z.number().int(),
    year: z.number().int(),
  }),
  concentration: z.object({
    top5CostShare: z.number().min(0).max(1),
    multipleWithoutTop5: scenario(z.number()),
  }),
  /** "indication": without the five largest companies the agent does not pay for itself. */
  evidence: z.enum(["supported", "indication"]),
});

const benchmarkRow = z.object({
  indicatorId: z.string(),
  sector: z.string(),
  sizeBand: z.string(),
  year: z.number().int(),
  p25: z.number(),
  p50: z.number(),
  p75: z.number(),
  n: z.number().int(),
});

const base = z.object({
  id: z.string(),
  title: z.string(),
  vertical: z.string(),
  generatedAt: z.string(),
  coverage: z.object({
    from: z.number().int(),
    to: z.number().int(),
    companies: z.number().int(),
    filings: z.number().int(),
  }),
  sources: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        url: z.string(),
        license: z.string(),
        coverage: z.string(),
        retrievedAt: z.string(),
      }),
    )
    .min(1),
  problems: z.array(problem).min(1),
  marketSizing: z.object({
    description: z.string(),
    value: z.number(),
    unit: z.string(),
    source: z.string(),
  }),
  methodology: z.string(),
  limitations: z.array(z.string()).min(1),
});

const publicReportSchema = base.extend({
  /** Latest year, all sizes, one row per sector, for the headline indicators. */
  sectors: z.array(benchmarkRow),
});
const fullReportSchema = base.extend({ benchmarks: z.array(benchmarkRow) });

export type PublicReport = z.infer<typeof publicReportSchema>;
export type ReportProblem = PublicReport["problems"][number];
export type SeriesPoint = z.infer<typeof point>;

/** Drops the thousands of benchmark rows the site does not show. */
export function toPublicReport(raw: unknown): PublicReport {
  const { benchmarks, ...rest } = fullReportSchema.parse(raw);
  const headline = new Set(rest.problems.map((p) => p.indicators[0].id));
  const sectors = benchmarks
    .filter(
      (b) =>
        headline.has(b.indicatorId) &&
        b.year === rest.coverage.to &&
        b.sizeBand === "all" &&
        b.sector !== "all",
    )
    .sort(
      (a, b) =>
        a.indicatorId.localeCompare(b.indicatorId) || a.sector.localeCompare(b.sector, "pt-BR"),
    );
  return publicReportSchema.parse({ ...rest, sectors });
}

const PEER_TEXT: Array<[keyof ReportProblem["peerGroups"], string]> = [
  ["sectorAndSize", "com o próprio setor e porte"],
  ["sector", "com o setor inteiro, de qualquer porte"],
  ["size", "com todas as de porte médio, de qualquer setor"],
  ["year", "com todas as companhias do ano"],
];

/** Who each company was compared with: small sectors fall back to wider groups. */
export function peersSentence(p: ReportProblem): string {
  const used = PEER_TEXT.filter(([k]) => p.peerGroups[k] > 0);
  const total = used.reduce((sum, [k]) => sum + p.peerGroups[k], 0);
  const parts = used.map(([k, text]) => `${p.peerGroups[k]} ${text}`);
  // semicolons: some of the items have a comma inside
  return `Comparamos ${total} empresas: ${parts.join("; ")}.`;
}

/** The benefit is time, not cash, until the company moves or reduces that capacity. */
export const CAPACITY_PROBLEMS: readonly string[] = ["custo_administrativo"];

export const reportSlug = (id: string) => id.replace(/_/g, "-");

const DIR = path.join(process.cwd(), "content/research");

export function listReports(): PublicReport[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .reverse()
    .map((f) => publicReportSchema.parse(JSON.parse(readFileSync(path.join(DIR, f), "utf8"))));
}

export function getReport(slug: string): PublicReport | undefined {
  return listReports().find((r) => reportSlug(r.id) === slug);
}

/**
 * Section 6 of the report: the median jumped in 2025, when the sample shrank.
 * The value is shown as provisional until a new year confirms it.
 */
const UNSTABLE_TYPICAL = ["capital_de_giro", "creditos_tributarios"];

/** Mid-size companies behind each cost, e.g. "69 a 81". Not the whole coverage. */
export function costSample(r: PublicReport): string | null {
  const n = r.problems.flatMap((p) => p.typicalCompany?.n ?? []);
  if (n.length === 0) return null;
  const [lo, hi] = [Math.min(...n), Math.max(...n)];
  return lo === hi ? `${lo}` : `${lo} a ${hi}`;
}

/** The fields the cost drawing needs, the typical company included when known. */
export const orbProblems = (r: PublicReport) =>
  r.problems.map((p) => ({
    id: p.id,
    title: p.title,
    evidence: p.evidence,
    costBrl: p.costBrl,
    typical: p.typicalCompany?.costBrl ?? null,
    provisional: UNSTABLE_TYPICAL.includes(p.id),
    top5: p.concentration.top5CostShare,
  }));
