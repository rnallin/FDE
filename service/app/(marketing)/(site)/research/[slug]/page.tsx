import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BandChart } from "@/components/site/band-chart";
import { CostOrbs } from "@/components/site/diagrams/cost-orbs";
import { SectorStrip } from "@/components/site/diagrams/sector-strip";
import { Md } from "@/components/site/markdown";
import { BucketTag, Container, Disclosure, H2, Lead, PageHeader, Section, TableScroll } from "@/components/site/ui";
import { Cta } from "@/components/site/cta";
import {
  CAPACITY_PROBLEMS,
  costSample,
  getReport,
  listReports,
  orbProblems,
  peersSentence,
  reportSlug,
  type PublicReport,
  type ReportProblem,
} from "@/lib/content/research";
import { brl, brlShort, day, int, num, pct, times } from "@/lib/format";

export const dynamicParams = false;
export const generateStaticParams = () => listReports().map((r) => ({ slug: reportSlug(r.id) }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = getReport((await params).slug);
  return r
    ? {
        title: r.title,
        description: `Gargalos de back-office em ${int(r.coverage.companies)} companhias abertas, ${r.coverage.from} a ${r.coverage.to}.`,
      }
    : {};
}

/** "Prazo médio (dias)", but not "… em dias de receita (dias)". */
const label = (i: { name: string; unit: string }) =>
  i.name.includes(i.unit) ? i.name : `${i.name} (${i.unit})`;

/** Assumption value with its unit: 0.1 alone could be 10% or ten cents. */
function assumptionValue({ value: v, unit }: ReportProblem["assumptions"][number]): string {
  if (unit === "fração") return pct(v);
  if (unit === "%") return `${num(v, 2)}%`;
  if (unit === "quantil") return `P${int(v * 100)}`;
  const [currency, per] = unit.split("/");
  if (currency === "R$") return brl(v, v % 1 ? 2 : 0) + (per ? `/${per}` : "");
  return `${v.toLocaleString("pt-BR")} ${unit}`;
}

const SCENARIOS = ["conservative", "base", "optimistic"] as const;

function CostTable({ p }: { p: ReportProblem }) {
  const t = p.typicalCompany;
  const back = CAPACITY_PROBLEMS.includes(p.id)
    ? "Retorno em horas liberadas no ano 1"
    : "Retorno no ano 1";
  const rows: Array<[string, (s: (typeof SCENARIOS)[number]) => string, boolean?]> = [
    ["Custo médio por empresa, ao ano", (s) => brlShort(p.costBrl[s])],
    ...(t
      ? ([
          ["Custo da empresa típica (mediana)", (s) => brlShort(t.costBrl[s]), true],
          [`${back}, na média`, (s) => times(p.roi[s].multiple)],
          [`${back}, média sem as cinco maiores`, (s) => times(p.concentration.multipleWithoutTop5[s])],
          [`${back}, empresa típica`, (s) => times(t.multiple[s]), true],
          ["Empresas em que o agente se paga", (s) => pct(t.payingShare[s], 0)],
        ] as Array<[string, (s: (typeof SCENARIOS)[number]) => string, boolean?]>)
      : []),
  ];
  return (
    <TableScroll>
      <table className="ledger min-w-[36rem]">
        <thead>
          <tr>
            <th>Porte médio</th>
            <th className="fig">Conservador</th>
            <th className="fig">Base</th>
            <th className="fig">Otimista</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([label, value, strong]) => (
            <tr key={label}>
              <td className={strong ? "font-semibold" : "text-ink-soft"}>{label}</td>
              {SCENARIOS.map((s) => (
                <td key={s} className={strong ? "fig font-semibold" : "fig"}>
                  {value(s)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </TableScroll>
  );
}

/** Setup plus 12 months of subscription, model and human oversight. */
function platformYear1(p: ReportProblem): number {
  const v = (id: string) => p.assumptions.find((a) => a.id === `plataforma_${id}`)?.value ?? 0;
  return v("implantacao") + 12 * (v("assinatura") + v("modelo") + v("supervisao_horas") * v("supervisao_custo_hora"));
}

/** Base value, large, with the range always next to it. */
function Figure({ label, show, values }: { label: string; show: (v: number) => string; values: Record<(typeof SCENARIOS)[number], number> }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="mt-2 text-ink-soft">{label}</dt>
      <dd>
        <span className="block text-5xl font-bold tracking-[-0.04em] sm:text-6xl">{show(values.base)}</span>
        <span className="mt-1.5 block text-sm text-ink-soft">
          {show(values.conservative)} a {show(values.optimistic)}
        </span>
      </dd>
    </div>
  );
}

function Problem({ p, report }: { p: ReportProblem; report: PublicReport }) {
  const head = p.indicators[0];
  const t = p.typicalCompany;
  const hours = CAPACITY_PROBLEMS.includes(p.id);
  const sourceName = (id: string) => report.sources.find((s) => s.id === id)?.name ?? id;
  return (
    <Section id={p.id} tone={p.rank % 2 ? "mist" : "paper"}>
      <H2>{p.title}</H2>
      {p.evidence === "indication" && (
        <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
          <strong className="text-heat">É um indício, não uma conclusão.</strong> Sem as cinco maiores empresas, o
          retorno médio cai para {p.concentration.multipleWithoutTop5.base.toLocaleString("pt-BR")}× e não cobre o custo
          da plataforma.
        </p>
      )}
      <dl className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-3">
        <Figure label={t ? "por ano, na empresa típica" : "por ano, na média das empresas"} show={brlShort} values={(t ?? p).costBrl} />
        {t && (
          <>
            <Figure
              label={`o custo da plataforma no ano 1${hours ? ", em horas liberadas" : ""} (1× empata)`}
              show={times}
              values={t.multiple}
            />
            <Figure label={`das ${t.n} companhias da amostra pagariam o agente`} show={(v) => pct(v, 0)} values={t.payingShare} />
          </>
        )}
      </dl>
      <p className="mt-6 text-sm text-ink-mute">
        Resultado de modelo. Captura e custo da plataforma são premissas, ainda sem piloto.
      </p>

      <div className="mt-16 grid items-center gap-12 lg:grid-cols-[1.5fr_1fr]">
        <div>
          <h3 className="mb-4 text-lg font-semibold">{label(head)}</h3>
          <BandChart series={head.series} unit={head.unit} title={head.name} />
        </div>
        <div className="rounded-3xl bg-[radial-gradient(120%_120%_at_100%_0%,#3b2410,var(--color-panel)_60%)] p-8">
          <BucketTag bucket={p.agentSolution.bucket} className="text-base font-semibold" />
          <p className="mt-3 text-lg leading-relaxed">{p.agentSolution.description}</p>
        </div>
      </div>

      <div className="mt-12 border-t border-ink-mute">
        <Disclosure title="Os três cenários">
          <CostTable p={p} />
          <p className="mt-4 max-w-[80ch] text-sm leading-relaxed">
            O custo é o excesso em relação aos pares. {peersSentence(p)} As cinco maiores respondem por{" "}
            {pct(p.concentration.top5CostShare, 0)} do custo.
            {t?.costBrl.conservative === 0 &&
              " No cenário conservador, a empresa típica já está na meta, e por isso o custo dela é zero."}
          </p>
          <p className="mt-3 max-w-[80ch] text-sm leading-relaxed">
            O retorno compara o benefício do ano 1 com o custo da plataforma, de {brl(platformYear1(p))}. A taxa de
            captura e o custo da plataforma são premissas do Forward, ainda sem piloto que as confirme.
            {hours && " Aqui o benefício são horas: só vira caixa se a empresa realocar ou reduzir essa capacidade."}
          </p>
        </Disclosure>
        <Disclosure title="O achado em texto">
          <p className="max-w-[78ch]">{p.summary}</p>
          <p className="mt-3 max-w-[78ch] text-sm">
            No gráfico, todas as companhias por ano: a linha é a mediana, e a faixa vai do P25 ao P75. Fórmula:{" "}
            {head.formula}
          </p>
        </Disclosure>
        <Disclosure title={`O método e as ${p.assumptions.length} premissas`}>
          <p className="max-w-[75ch]">{p.costMethod}</p>
          <div className="mt-4">
            <TableScroll>
              <table className="ledger min-w-[44rem] !text-sm">
                <thead>
                  <tr>
                    <th>Premissa</th>
                    <th className="fig">Valor</th>
                    <th className="!pl-6">Fonte</th>
                  </tr>
                </thead>
                <tbody>
                  {p.assumptions.map((a) => (
                    <tr key={a.id}>
                      <td>{a.text}</td>
                      <td className="fig text-ink">{assumptionValue(a)}</td>
                      <td className="!pl-6">{sourceName(a.source)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </div>
        </Disclosure>
      </div>
    </Section>
  );
}

/** The drawing first; the same numbers as a table, one click away. */
function Sectors({ report }: { report: PublicReport }) {
  const heads = report.problems.map((p) => p.indicators[0]);
  const sectors = [...new Set(report.sectors.map((s) => s.sector))].sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
  const cell = (sector: string, id: string) =>
    report.sectors.find((s) => s.sector === sector && s.indicatorId === id);
  return (
    <>
      <SectorStrip
        heads={heads.map(label)}
        rows={sectors.map((s) => ({ sector: s, values: heads.map((h) => cell(s, h.id)?.p50 ?? null) }))}
      />
      <div className="mt-12 border-t border-ink-mute">
        <Disclosure title="Todos os setores em tabela">
          <TableScroll>
            <table className="ledger min-w-[46rem]">
              <thead>
                <tr>
                  <th>Setor</th>
                  {heads.map((h) => (
                    <th key={h.id} className="fig !whitespace-normal !font-sans">
                      {label(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sectors.map((s) => (
                  <tr key={s}>
                    <td>{s}</td>
                    {heads.map((h) => {
                      const c = cell(s, h.id);
                      return (
                        <td key={h.id} className="fig">
                          {c ? num(c.p50) : <span className="text-ink-mute">sem amostra</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </Disclosure>
      </div>
    </>
  );
}

export default async function ReportPage({ params }: Props) {
  const report = getReport((await params).slug);
  if (!report) notFound();
  const { coverage, marketSizing: m } = report;
  const sample = costSample(report);
  return (
    <>
      <PageHeader
        title={report.title}
        lead={`${int(coverage.companies)} companhias abertas, ${coverage.to - coverage.from + 1} anos de demonstrações.${sample ? ` Os custos vêm das ${sample} de porte médio.` : ""}`}
      />
      <Container className="pb-20 pt-8">
        <CostOrbs problems={orbProblems(report)} sample={costSample(report)} />
        <div className="mt-14 max-w-[52rem] rounded-3xl border border-dashed border-ink-mute/70 p-7 sm:p-8">
          <h2 className="text-lg font-bold">Leia antes dos números</h2>
          <p className="mt-2 leading-relaxed text-ink-soft">
            É quanto se gasta por ano acima dos pares, não economia, e os três valores não se somam. A amostra é
            pequena.{" "}
            <a href="#limites" className="font-semibold text-accent underline decoration-accent/35 underline-offset-4 hover:decoration-accent">
              Ver as {report.limitations.length} limitações
            </a>
          </p>
        </div>
      </Container>

      {report.problems.map((p) => (
        <Problem key={p.id} p={p} report={report} />
      ))}

      <Section tone={report.problems.length % 2 ? "paper" : "mist"}>
        <H2>Compare com o seu setor</H2>
        <Lead>
          Mediana de {coverage.to}, com companhias de todos os portes. Só setores com pelo menos 10.
        </Lead>
        <div className="mt-8">
          <Sectors report={report} />
        </div>
      </Section>

      <Section tone={report.problems.length % 2 ? "mist" : "paper"}>
        <H2>
          {int(m.value)} {m.unit}
        </H2>
        <Lead>{m.description}</Lead>
      </Section>

      <Section id="limites">
        <H2>Por trás dos números</H2>
        <div className="mt-8 border-t border-ink-mute">
          <Disclosure title="O que este estudo não mostra">
            <ul className="max-w-[75ch] list-disc space-y-3 pl-5 leading-relaxed text-ink-soft marker:text-accent">
              {report.limitations.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="Como fizemos">
            <div className="prose-fde max-w-[75ch]">
              <Md>{report.methodology}</Md>
            </div>
          </Disclosure>
          <Disclosure title={`As ${report.sources.length} fontes`}>
            <TableScroll>
              <table className="ledger min-w-[48rem] !text-sm">
                <thead>
                  <tr>
                    <th>Base</th>
                    <th>Cobertura</th>
                    <th>Licença</th>
                    <th>Coleta</th>
                  </tr>
                </thead>
                <tbody>
                  {report.sources.map((s) => (
                    <tr key={s.id}>
                      <td>
                        {/^https?:/.test(s.url) ? (
                          <a href={s.url} rel="noreferrer" className="font-semibold text-accent hover:underline">
                            {s.name}
                          </a>
                        ) : (
                          <span className="font-semibold">{s.name}</span>
                        )}
                      </td>
                      <td>{s.coverage}</td>
                      <td>{s.license}</td>
                      <td className="whitespace-nowrap">{day(s.retrievedAt.slice(0, 10))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </Disclosure>
        </div>
        <p className="mt-6 text-sm text-ink-mute">Relatório gerado em {day(report.generatedAt.slice(0, 10))}.</p>
      </Section>
      <Cta />
    </>
  );
}
