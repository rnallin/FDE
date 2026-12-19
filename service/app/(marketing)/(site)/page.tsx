import { ButtonLink, Container, H2, Lead, Section, TextLink } from "@/components/site/ui";
import { ApprovalGate } from "@/components/site/diagrams/approval-gate";
import { CostOrbs } from "@/components/site/diagrams/cost-orbs";
import { LivingOperation } from "@/components/site/diagrams/living-operation";
import { Terminal } from "@/components/site/diagrams/terminal";
import { TimeStrip } from "@/components/site/diagrams/time-strip";
import { Cta } from "@/components/site/cta";
import { loadOperation } from "@/lib/content/operation";
import { costSample, listReports, orbProblems, reportSlug } from "@/lib/content/research";

export default function Home() {
  const report = listReports()[0];
  return (
    <>
      <header className="relative overflow-hidden">
        <Container className="grid items-center gap-12 pb-20 pt-12 lg:grid-cols-[1fr_1.25fr] lg:gap-4 lg:pb-12 lg:pt-4">
          <div className="relative z-10">
            <h1 className="text-balance text-[2.75rem] font-bold leading-[0.98] tracking-[-0.04em] sm:text-7xl lg:text-[4.5rem]">
              Veja onde sua empresa trava
            </h1>
            <p className="mt-6 max-w-[36ch] text-lg leading-relaxed text-ink-soft sm:text-xl">
              Agentes auditam sua operação, calculam o custo em reais e executam o que você aprova.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/agendar">Agendar diagnóstico</ButtonLink>
              <ButtonLink href="/demo" variant="outline">
                Ver auditoria de exemplo
              </ButtonLink>
            </div>
          </div>
          <LivingOperation op={loadOperation()} />
        </Container>
      </header>

      <Section>
        <H2>Nem todo minuto precisa de IA</H2>
        <Lead>Primeiro some o que não deveria existir. Depois entra a regra simples. O agente vem por último.</Lead>
        <div className="mt-12">
          <TimeStrip />
        </div>
        <p className="mt-8 text-sm text-ink-mute">
          Contas a pagar de uma empresa fictícia. Faturas com divergência levam mais 15 minutos de uma pessoa.
        </p>
      </Section>

      <Section tone="mist">
        <H2>Três gargalos, medidos em dados públicos</H2>
        <div className="mt-10">
          <CostOrbs problems={orbProblems(report)} sample={costSample(report)} />
        </div>
        <div className="mt-3 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <p className="max-w-[78ch] text-sm leading-relaxed text-ink-soft">
            É quanto se gasta por ano acima dos pares, não economia, e os três não se somam. Fontes: CVM e Banco Central.
          </p>
          <p className="shrink-0">
            <TextLink href={`/research/${reportSlug(report.id)}`}>Ler o estudo</TextLink>
          </p>
        </div>
      </Section>

      <Section>
        <H2>O agente propõe. Você decide.</H2>
        <Lead>Experimente: nada chega ao ERP enquanto você não aprovar.</Lead>
        <div className="mt-14">
          <ApprovalGate />
        </div>
      </Section>

      <Section tone="mist">
        <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.35fr]">
          <div>
            <H2>Comece no Claude, com uma pasta</H2>
            <Lead>O plugin audita os arquivos que você já exporta do ERP.</Lead>
            <div className="mt-8">
              <ButtonLink href="/plugin" variant="outline">
                Conhecer o plugin
              </ButtonLink>
            </div>
          </div>
          <Terminal />
        </div>
      </Section>
      <Cta />
    </>
  );
}
