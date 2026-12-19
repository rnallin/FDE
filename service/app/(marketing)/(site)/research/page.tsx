import type { Metadata } from "next";
import { ButtonLink, Container, H2, PageHeader, Section } from "@/components/site/ui";
import { CostOrbs } from "@/components/site/diagrams/cost-orbs";
import { Cta } from "@/components/site/cta";
import { costSample, listReports, orbProblems, reportSlug } from "@/lib/content/research";
import { int } from "@/lib/format";

export const metadata: Metadata = {
  title: "Research",
  description:
    "Estudos State of Work: como operações funcionam no Brasil e quanto custam os gargalos, a partir de dados públicos.",
};

export default function ResearchIndex() {
  return (
    <>
      <PageHeader
        title="O Brasil que trabalha, medido em dados públicos"
        lead="Todo número tem fonte, fórmula e premissa publicadas."
      />
      {listReports().map((r) => (
        <Container key={r.id} className="py-14 sm:py-20">
          <article>
            <H2>{r.title}</H2>
            <dl className="mt-8 flex flex-wrap gap-x-14 gap-y-5">
              {[
                [int(r.coverage.companies), "companhias"],
                [int(r.coverage.filings), "demonstrações"],
                [String(r.coverage.to - r.coverage.from + 1), "anos de dados"],
              ].map(([v, l]) => (
                <div key={l} className="flex flex-col-reverse">
                  <dt className="text-ink-soft">{l}</dt>
                  <dd className="text-4xl font-bold tracking-[-0.035em] sm:text-5xl">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-14">
              <CostOrbs problems={orbProblems(r)} sample={costSample(r)} />
            </div>
            <p className="mt-3 max-w-[78ch] text-sm leading-relaxed text-ink-soft">
              É quanto se gasta por ano acima dos pares, não economia, e os três não se somam. Fontes: CVM e Banco Central.
            </p>
            <div className="mt-8">
              <ButtonLink href={`/research/${reportSlug(r.id)}`}>Ler o estudo</ButtonLink>
            </div>
          </article>
        </Container>
      ))}
      <Section tone="mist">
        <div className="grid gap-x-10 gap-y-12 md:grid-cols-3">
          {[
            ["Só dado público", "Com licença e data da coleta."],
            ["Conta feita por código", "Nenhum número sai de um modelo de IA."],
            ["Limite declarado", "Hipótese que não se confirma também aparece."],
          ].map(([t, d]) => (
            <div key={t}>
              <h3 className="text-2xl font-bold tracking-[-0.02em]">{t}</h3>
              <p className="mt-2 text-ink-soft">{d}</p>
            </div>
          ))}
        </div>
      </Section>
      <Cta />
    </>
  );
}
