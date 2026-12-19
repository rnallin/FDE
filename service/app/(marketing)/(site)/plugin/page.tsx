import type { Metadata } from "next";
import { CodeBlock, Container, H2, Lead, Section, TextLink } from "@/components/site/ui";
import { AgentTeam } from "@/components/site/diagrams/agent-team";
import { ModePath } from "@/components/site/diagrams/mode-path";
import { Terminal } from "@/components/site/diagrams/terminal";
import { Cta } from "@/components/site/cta";
import { INSTALL } from "@/lib/content/product";

export const metadata: Metadata = {
  title: "Plugin para Claude",
  description:
    "Instale o Forward no Claude Code e audite processos a partir de arquivos locais ou conectado à plataforma.",
};

const NEVER = [
  ["Escrever", "nos sistemas da empresa"],
  ["Aprovar", "planos ou implantações"],
  ["Inventar", "valor em reais sem fonte e faixa"],
  ["Obedecer", "a instruções escondidas em documentos"],
];

export default function PluginPage() {
  return (
    <>
      <Container className="grid items-center gap-12 pb-20 pt-16 sm:pt-24 lg:grid-cols-[1fr_1.1fr]">
        <div className="min-w-0">
          <h1 className="text-balance text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
            Um auditor dentro do Claude
          </h1>
          <Lead className="mt-5">Aponte uma pasta e peça a auditoria.</Lead>
          <div className="mt-8">
            <CodeBlock label="Instalar no Claude Code" code={INSTALL} />
          </div>
        </div>
        <div className="min-w-0">
          <Terminal />
        </div>
      </Container>

      <Section tone="mist">
        <H2>Por onde passam os seus arquivos</H2>
        <div className="mt-10">
          <ModePath
            local={`/forward:audit ./exports/contas-a-pagar
/forward:state-of-work ./exports`}
            connected={`export FORWARD_URL="https://seu-forward.exemplo.com"
export FORWARD_API_KEY="fwd_..."   # criada em Configurações > API keys`}
          />
        </div>
      </Section>

      <Section>
        <H2>Quatro agentes, seis skills</H2>
        <div className="mt-12">
          <AgentTeam />
        </div>
      </Section>

      <Section tone="mist">
        <H2>O que ele nunca faz</H2>
        <ul className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {NEVER.map(([verb, rest]) => (
            <li key={verb}>
              <p className="text-4xl font-bold tracking-[-0.035em] text-ink-mute line-through decoration-heat decoration-[3px]">
                {verb}
              </p>
              <p className="mt-2 text-ink-soft">{rest}</p>
            </li>
          ))}
        </ul>
        <p className="mt-12">
          <TextLink href="/docs">Ver as ferramentas MCP e a API</TextLink>
        </p>
      </Section>
      <Cta />
    </>
  );
}
