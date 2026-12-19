import type { Metadata } from "next";
import { H2, Lead, PageHeader, Section } from "@/components/site/ui";
import { CostSliders } from "@/components/site/diagrams/cost-sliders";
import { CycleLoop } from "@/components/site/diagrams/cycle-loop";
import { Destiny } from "@/components/site/diagrams/destiny";
import { DriftMonitor } from "@/components/site/diagrams/drift-monitor";
import { Fan, type FanRow } from "@/components/site/diagrams/fan";
import { Cta } from "@/components/site/cta";
import { DEFAULT_HOURLY_BRL, DEFAULT_HOURLY_SOURCE } from "@/lib/roi/hourly";

export const metadata: Metadata = {
  title: "Plataforma",
  description:
    "O ciclo do Forward em oito etapas: do inventário da operação à automação em produção, com duas aprovações humanas.",
};

const SOURCES: FanRow[] = [
  { name: "Planilhas", note: "CSV de qualquer sistema" },
  { name: "Postgres", note: "Só leitura" },
  { name: "API REST", note: "Com OpenAPI" },
  { name: "MCP", note: "Servidores que você já tem" },
  { name: "Reuniões", note: "VTT, TXT e CSV" },
  { name: "Omie e TOTVS", note: "Planejado", dashed: true },
  { name: "Gong e Fireflies", note: "Planejado", dashed: true },
];

export default function Plataforma() {
  return (
    <>
      <PageHeader title="Um ciclo que não para de auditar" lead="Oito etapas. Em duas, quem decide é você." />
      <Section className="!pt-6 sm:!pt-8">
        <CycleLoop />
      </Section>

      <Section tone="mist">
        <H2>Três perguntas antes de automatizar</H2>
        <div className="mt-10">
          <Destiny />
        </div>
      </Section>

      <Section>
        <H2>Quanto custa um processo seu?</H2>
        <div className="mt-12">
          <CostSliders hourlyBrl={DEFAULT_HOURLY_BRL} hourlySource={DEFAULT_HOURLY_SOURCE} />
        </div>
      </Section>

      <Section tone="mist">
        <H2>Depois de implantar, ele continua olhando</H2>
        <Lead>Os indicadores são refeitos todo dia, sem gastar com modelo de IA.</Lead>
        <div className="mt-12">
          <DriftMonitor />
        </div>
      </Section>

      <Section>
        <H2>Conecta com o que você já usa</H2>
        <div className="mt-12">
          <Fan rows={SOURCES} inward hub="Forward" />
        </div>
      </Section>
      <Cta />
    </>
  );
}
