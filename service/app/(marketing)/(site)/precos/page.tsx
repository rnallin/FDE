import type { Metadata } from "next";
import { ButtonLink, Disclosure, H2, PageHeader, Section } from "@/components/site/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Preços",
  description: "Três formas de usar o Forward: plugin local, diagnóstico e assinatura.",
};

const PLANS = [
  {
    name: "Plugin local",
    price: "Gratuito",
    note: "Você usa a sua assinatura do Claude.",
    sign: "once",
    items: ["Auditoria dos seus arquivos", "Relatório State of Work"],
    cta: ["/plugin", "Instalar o plugin"],
  },
  {
    name: "Diagnóstico",
    price: "Sob consulta",
    note: "Quatro semanas. Um processo é gratuito para os primeiros clientes.",
    sign: "mapped",
    items: ["Conexão com os seus sistemas, só leitura", "Comparação com o mercado", "Mapa validado por um FDE humano"],
    cta: ["/agendar", "Agendar diagnóstico"],
  },
  {
    name: "Assinatura",
    price: "Sob consulta",
    note: "Depende das áreas e do volume.",
    sign: "running",
    items: ["Automações em produção", "Monitoramento diário", "Teto mensal de gasto com IA"],
    cta: ["/agendar", "Falar com a equipe"],
  },
] as const;

const FAQ = [
  ["Preciso trocar de sistema?", "Não. O Forward lê o que você já usa, por planilha, banco de dados, API ou MCP."],
  ["Posso usar a minha chave de modelo?", "Sim. Com a sua chave da Anthropic ou da OpenAI, o custo de IA vai direto para a sua conta."],
  ["O que acontece se o gasto com IA passar do teto?", "O agente para e avisa. Ele só volta a chamar modelos quando você aumenta o teto ou o mês vira."],
  ["E se o diagnóstico mostrar que não vale a pena?", "Ele diz isso. Na nossa pesquisa, nem todo problema se paga em toda empresa, e o relatório mostra quando não se paga."],
] as const;

/** One look, the whole map, or an operation that keeps running. Not a scale. */
function Sign({ kind }: { kind: (typeof PLANS)[number]["sign"] }) {
  const dots = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);
  return (
    <svg viewBox="0 0 120 120" className="h-28 w-28" aria-hidden>
      <circle cx="60" cy="60" r="48" fill="none" stroke={kind === "once" ? "var(--color-rule)" : "var(--color-agent)"} strokeOpacity={kind === "once" ? 1 : 0.4} strokeWidth="1.5" />
      {kind === "running" && (
        <circle cx="60" cy="60" r="48" fill="none" stroke="var(--color-agent)" strokeWidth="4" pathLength="100" className="flow flow-slow" />
      )}
      {dots.map((a, i) => (
        <circle
          key={a}
          cx={Math.round(60 + 48 * Math.cos(a))}
          cy={Math.round(60 + 48 * Math.sin(a))}
          r="5"
          fill={kind === "once" && i !== 7 ? "var(--color-ink-mute)" : "var(--color-agent)"}
        />
      ))}
      <circle cx="60" cy="60" r="16" fill="var(--color-agent)" opacity="0.25" className={kind === "running" ? "breathe" : undefined} />
      <circle cx="60" cy="60" r="7" fill="var(--color-agent)" />
    </svg>
  );
}

export default function Precos() {
  return (
    <>
      <PageHeader title="Comece sem pagar" lead="Continue se a conta fechar. A proposta chega com o retorno em três cenários." />
      <Section className="!pt-8">
        <div className="grid gap-5 lg:grid-cols-3">
          {PLANS.map((p) => {
            const main = p.name === "Diagnóstico";
            return (
              <div key={p.name} className={cn("flex flex-col rounded-3xl p-8", main ? "bg-panel ring-1 ring-agent/60" : "border border-rule")}>
                <Sign kind={p.sign} />
                <h2 className="mt-8 text-lg font-semibold text-ink-soft">{p.name}</h2>
                <p className="mt-1 text-4xl font-bold tracking-[-0.035em]">{p.price}</p>
                <p className="mt-2 min-h-12 text-sm leading-relaxed text-ink-soft">{p.note}</p>
                <ul className="mb-8 mt-6 flex-1 space-y-2.5">
                  {p.items.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
                <ButtonLink href={p.cta[0]} variant={main ? "primary" : "outline"}>
                  {p.cta[1]}
                </ButtonLink>
              </div>
            );
          })}
        </div>
      </Section>
      <Section tone="mist">
        <div className="grid gap-12 lg:grid-cols-[1fr_1.35fr]">
          <H2>Antes de decidir</H2>
          <div className="border-t border-ink-mute">
            {FAQ.map(([q, a]) => (
              <Disclosure key={q} title={q}>
                {a}
              </Disclosure>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
