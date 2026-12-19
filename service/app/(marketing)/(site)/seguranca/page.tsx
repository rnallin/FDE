import type { Metadata } from "next";
import { Disclosure, H2, Lead, PageHeader, Section, TextLink } from "@/components/site/ui";
import { Fan, type FanRow } from "@/components/site/diagrams/fan";
import { Redactor } from "@/components/site/diagrams/redactor";
import { Cta } from "@/components/site/cta";

export const metadata: Metadata = {
  title: "Segurança",
  description:
    "O que já protege os dados no Forward, o que ainda está em construção e quais fornecedores recebem informação.",
};

const TODAY = [
  ["Leitura por padrão", "Conectores nascem em modo leitura. Uma escrita só sai depois de uma aprovação registrada."],
  ["Decisão humana", "Só uma pessoa autenticada aprova. Chaves de API e agentes são recusados, mesmo com papel de dono."],
  ["Isolamento por empresa", "Toda consulta a dado de cliente filtra pela organização e passa por uma checagem de acesso."],
  ["Papéis de acesso", "Dono, administrador, operador e leitor, verificados no servidor a cada ação."],
  ["Credenciais cifradas", "Acessos de conectores e chaves de modelo ficam cifrados com AES-256-GCM. A chave pode ser trocada sem parar o sistema."],
  ["Conexões cifradas", "O Forward só se conecta a outros sistemas com TLS 1.3 e confere o certificado do servidor. Sem isso, a conexão é recusada."],
  ["Dados pessoais mascarados", "CPF, CNPJ, e-mail, telefone e cartão viram marcadores antes de chegar ao provedor de IA."],
  ["Detecção de instrução maliciosa", "Textos externos passam por um filtro. O que parece suspeito vai para revisão."],
  ["Chaves com escopo e validade", "Cada chave de API só faz o que foi marcado e expira em até um ano. Guardamos apenas o hash."],
  ["Trilha de auditoria", "Cada ação do agente fica registrada com o motivo."],
  ["Teto de gasto com IA", "O limite mensal bloqueia novas chamadas quando é atingido."],
];

const BUILDING = [
  ["Isolamento também no banco (RLS)", "Uma segunda barreira, além da que já existe na aplicação."],
  ["Chave de cifra por empresa", "Hoje uma chave mestra protege todas as credenciais."],
  ["Proteção pós-quântica em todo o caminho", "Os provedores de IA e a hospedagem já aceitam a troca de chaves híbrida, que resiste a um futuro computador quântico. O banco de dados ainda não aceita."],
  ["Conexão por OAuth", "Para não precisar guardar senha de sistema."],
  ["Máscara para nomes próprios", "Nomes citados no meio de uma reunião ainda não são mascarados."],
  ["Retenção e exclusão automáticas", "Hoje a exclusão de dados é feita sob pedido."],
  ["Login único (SSO)", "Para empresas que centralizam acesso."],
  ["Certificação SOC 2 ou ISO 27001", "Não temos nenhuma certificação hoje."],
];

const VENDORS: FanRow[] = [
  { name: "Supabase, São Paulo", note: "Banco de dados. Dados da empresa" },
  { name: "Anthropic e OpenAI", note: "Modelos. Textos com dados pessoais mascarados" },
  { name: "Vercel AI Gateway e TypeSafe AI", note: "Classificação. Textos com dados pessoais mascarados" },
  { name: "Vercel", note: "Hospedagem. Tráfego do aplicativo" },
  { name: "Inngest", note: "Opcional. Só identificadores e contagens", dashed: true },
  { name: "Slack", note: "Opcional. Só o texto do alerta", dashed: true },
];

export default function Seguranca() {
  return (
    <>
      <PageHeader title="Seus dados não chegam crus à IA" lead="Escreva um CPF, um e-mail ou um telefone e veja." />
      <Section className="!pt-6 sm:!pt-8">
        <Redactor />
      </Section>

      <Section tone="mist">
        <H2>Quem recebe o quê</H2>
        <Lead>Todas as conexões usam TLS 1.3 com certificado conferido.</Lead>
        <div className="mt-12">
          <Fan rows={VENDORS} inward={false} hub="Forward" />
        </div>
        <p className="mt-8 max-w-[65ch] text-ink-soft">
          Com a sua própria chave de modelo, vale o contrato que a empresa já tem com o provedor.
        </p>
      </Section>

      <Section>
        <div className="grid gap-x-16 gap-y-14 lg:grid-cols-2">
          <div>
            <H2 className="!text-3xl">Em funcionamento</H2>
            <div className="mt-6 border-t border-agent">
              {TODAY.map(([t, d]) => (
                <Disclosure key={t} title={t}>
                  {d}
                </Disclosure>
              ))}
            </div>
          </div>
          <div>
            <H2 className="!text-3xl">Ainda falta</H2>
            <div className="mt-6 border-t border-dashed border-heat">
              {BUILDING.map(([t, d]) => (
                <Disclosure key={t} title={t}>
                  {d}
                </Disclosure>
              ))}
            </div>
            <p className="mt-6 text-ink-soft">
              Algum destes é requisito para você? <TextLink href="/agendar">Conte no agendamento</TextLink>.
            </p>
          </div>
        </div>
      </Section>
      <Cta />
    </>
  );
}
