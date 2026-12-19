import fs from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { BucketTag, Container, Disclosure, H2, Lead, PageHeader, Section, TableScroll, type Bucket } from "@/components/site/ui";
import { LivingOperation } from "@/components/site/diagrams/living-operation";
import { loadOperation, ptText } from "@/lib/content/operation";
import { Cta } from "@/components/site/cta";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";
import { brl, brlShort, int, num } from "@/lib/format";

export const metadata: Metadata = {
  title: "Auditoria de exemplo",
  description: "Um ciclo completo do Forward sobre uma empresa fictícia, com dados sintéticos.",
};

type Demo = {
  briefing: { companyName: string; industry: string; headcount: number };
  stateOfWork: StateOfWorkContent;
  opportunities: Array<{
    id: string;
    title: string;
    bucket: Bucket | null;
    monthlyValueBrl: string | null;
    monthlyHoursSaved: string | null;
  }>;
  roi: { itemsProcessed: number; hoursSaved: number } | null;
  steps: Array<{ node: string; summary: string | null }>;
};

// Written by `npm run demo:snapshot`: a real run of the harness, with the mock model.
const load = (): Demo =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), "public/demo-audit.json"), "utf8"));


const NODES: Record<string, string> = {
  discover: "Descobrir",
  map: "Mapear",
  diagnose: "Diagnosticar",
  prioritize: "Priorizar",
  approve_plan: "Aprovar o plano",
  design: "Desenhar",
  eval: "Avaliar",
  approve_deploy: "Aprovar a implantação",
  deploy: "Implantar",
  observe: "Monitorar",
  improve: "Melhorar",
};

export default function DemoPage() {
  const d = load();
  const sow = d.stateOfWork;
  const total = sow.totalBottleneckCostBrl;
  const widest = Math.max(...sow.processes.map((p) => p.bottleneckCostBrl.optimistic));
  const opportunities = [...d.opportunities].sort(
    (a, b) => Number(b.monthlyValueBrl ?? 0) - Number(a.monthlyValueBrl ?? 0),
  );
  return (
    <>
      <div className="relative isolate overflow-hidden">
      <PageHeader
        title={`Auditoria de exemplo: ${d.briefing.companyName}`}
        lead={`Empresa fictícia, ${d.briefing.headcount} funcionários. O ciclo rodou de verdade, sobre dados sintéticos.`}
      />
      <Container className="pb-20">
        <LivingOperation op={loadOperation()} />
      </Container>
      </div>

      <Section tone="mist">
        <H2>{brlShort(total.base)} por ano de custo endereçável bruto</H2>
        <Lead>
          De {brlShort(total.conservative)} a {brlShort(total.optimistic)}, com ±20% nos tempos. Não é economia, e o retrabalho ficou
          de fora.
        </Lead>
        <ul className="mt-12 space-y-7">
          {sow.processes.map((p) => {
            const c = p.bottleneckCostBrl;
            return (
              <li key={p.key}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-lg font-semibold">{ptText(p.name)}</span>
                  <span className="text-2xl font-bold tracking-[-0.02em] sm:text-3xl">{brlShort(c.base)}</span>
                </div>
                <div className="relative mt-2.5 h-3 rounded-full bg-panel" aria-hidden>
                  <span className="absolute inset-y-0 left-0 rounded-full bg-heat/25" style={{ width: `${(c.optimistic / widest) * 100}%` }} />
                  <span className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#a01c12] to-[#ff7a45]" style={{ width: `${(c.base / widest) * 100}%` }} />
                </div>
                <p className="mt-1.5 text-sm text-ink-soft">
                  {brlShort(c.conservative)} a {brlShort(c.optimistic)}, com {int(p.volumePerMonth)} itens por mês
                </p>
              </li>
            );
          })}
        </ul>
        <div className="mt-10 border-t border-ink-mute">
          <Disclosure title="As premissas do cálculo">
            <ul className="max-w-[75ch] list-disc space-y-2 pl-5 marker:text-accent">
              {sow.assumptions.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </Disclosure>
          <Disclosure title="O que fazer primeiro, em ordem de valor">
            <TableScroll>
              <table className="ledger min-w-[40rem]">
                <thead>
                  <tr>
                    <th>Oportunidade</th>
                    <th>Destino</th>
                    <th className="fig">Horas/mês</th>
                    <th className="fig">Custo bruto/mês</th>
                  </tr>
                </thead>
                <tbody>
                  {opportunities.map((o) => (
                    <tr key={o.id}>
                      <th scope="row">{ptText(o.title)}</th>
                      <td>{o.bucket && <BucketTag bucket={o.bucket} />}</td>
                      <td className="fig">{num(Number(o.monthlyHoursSaved ?? 0), 0)}</td>
                      <td className="fig">{brl(Number(o.monthlyValueBrl ?? 0))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p className="mt-4 max-w-[75ch] text-sm">
              Cenário base, com o mesmo custo-hora e os mesmos tempos. As linhas são recortes do mesmo custo, não
              valores a somar a ele.
            </p>
          </Disclosure>
        </div>
      </Section>

      <Section>
        <div className="grid gap-14 lg:grid-cols-[1fr_1.5fr]">
          <div className="lg:sticky lg:top-28 lg:self-start">
            <H2>Uma auditoria, do início ao fim</H2>
            {d.roi && (
              <p className="mt-8">
                <span className="block text-6xl font-bold tracking-[-0.04em] text-accent sm:text-7xl">
                  {d.roi.itemsProcessed}
                </span>
                <span className="mt-1 block max-w-[34ch] text-ink-soft">
                  faturas resolvidas sem uma pessoa, {num(d.roi.hoursSaved)} horas de trabalho. As demais foram para
                  alguém decidir.
                </span>
              </p>
            )}
          </div>
          <ol className="relative">
            <li aria-hidden className="absolute bottom-6 left-[0.6875rem] top-6 w-px bg-gradient-to-b from-heat to-agent" />
            {d.steps.map((s) => {
              const human = s.node.startsWith("approve");
              return (
                <li key={s.node} className="relative grid grid-cols-[1.4375rem_1fr] gap-x-6 py-4">
                  <span
                    aria-hidden
                    className={`mt-1 h-[1.4375rem] w-[1.4375rem] rounded-full border-2 ${human ? "border-human bg-ground" : "border-ground bg-agent"}`}
                  />
                  <div>
                    <h3 className={`text-lg font-bold ${human ? "text-human" : ""}`}>{NODES[s.node] ?? s.node}</h3>
                    <p className="mt-0.5 text-ink-soft">
                      {s.summary ? ptText(s.summary) : ""}
                      {s.node === "eval" && " São dados sintéticos, de regra fixa: com os reais, espere menos na primeira rodada."}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </Section>
      <Cta />
    </>
  );
}
