import type { Metadata } from "next";
import { CodeBlock, Container, PageHeader, TableScroll } from "@/components/site/ui";
import { INSTALL } from "@/lib/content/product";
import { MCP_TOOLS, REST_ENDPOINTS, SCOPES } from "@/lib/content/api-reference";

export const metadata: Metadata = {
  title: "Docs",
  description: "Instalação do plugin, chaves de API, ferramentas MCP e endpoints REST do Forward.",
};

const SECTIONS = [
  ["inicio", "Início rápido"],
  ["chaves", "Chaves e escopos"],
  ["mcp", "Servidor MCP"],
  ["rest", "API REST"],
  ["erros", "Erros"],
] as const;

const MCP_CONFIG = `{
  "mcpServers": {
    "forward": {
      "type": "http",
      "url": "https://seu-forward.exemplo.com/api/mcp",
      "headers": { "Authorization": "Bearer fwd_..." }
    }
  }
}`;

function Scope({ s }: { s: string }) {
  return <code className="rounded bg-mist px-1.5 py-0.5 font-mono text-[0.8125rem]">{s}</code>;
}

export default function Docs() {
  return (
    <>
      <PageHeader
        title="Documentação"
        lead="Conecte o Forward ao Claude, a outro cliente MCP ou ao seu próprio código."
      />
      <Container className="grid gap-12 py-12 lg:grid-cols-[12rem_1fr]">
        <nav aria-label="Nesta página" className="lg:sticky lg:top-24 lg:self-start">
          <ul className="flex flex-wrap gap-x-5 gap-y-2 lg:block lg:space-y-2.5">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="text-ink-soft hover:text-accent hover:underline">
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="prose-fde min-w-0 max-w-3xl [&_h2]:!mt-0">
          <section id="inicio" className="space-y-5">
            <h2>Início rápido</h2>
            <p>Instale o plugin e rode a primeira auditoria. Não é preciso ter conta.</p>
            <CodeBlock label="Terminal" code={INSTALL} />
            <CodeBlock label="No Claude Code" code="/forward:audit ./pasta-com-exportacoes" />
            <p>
              Para usar os dados da sua empresa no Forward, crie uma chave em{" "}
              <strong>Configurações &gt; API keys</strong> e defina duas variáveis antes de abrir o
              Claude Code.
            </p>
            <CodeBlock
              label="Terminal"
              code={`export FORWARD_URL="https://seu-forward.exemplo.com"
export FORWARD_API_KEY="fwd_..."`}
            />
          </section>

          <section id="chaves" className="!mt-16 space-y-5">
            <h2>Chaves e escopos</h2>
            <p>
              A chave aparece uma única vez, na criação. Ela vale por 30, 90 ou 365 dias e só faz o
              que o escopo permite. Uma chave nova começa apenas com leitura.
            </p>
            <TableScroll>
              <table className="ledger min-w-[28rem]">
                <thead>
                  <tr>
                    <th>Escopo</th>
                    <th>O que permite</th>
                  </tr>
                </thead>
                <tbody>
                  {SCOPES.map(([s, d]) => (
                    <tr key={s}>
                      <td><Scope s={s} /></td>
                      <td className="text-ink-soft">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p>Nenhum escopo permite aprovar planos ou implantações. Isso só uma pessoa faz, no console.</p>
          </section>

          <section id="mcp" className="!mt-16 space-y-5">
            <h2>Servidor MCP</h2>
            <p>O plugin já traz esta configuração. Em outro cliente MCP, use:</p>
            <CodeBlock label="Configuração do cliente MCP" code={MCP_CONFIG} />
            <TableScroll>
              <table className="ledger min-w-[36rem]">
                <thead>
                  <tr>
                    <th>Ferramenta</th>
                    <th>O que devolve</th>
                    <th>Escopo</th>
                  </tr>
                </thead>
                <tbody>
                  {MCP_TOOLS.map((t) => (
                    <tr key={t.name}>
                      <td className="whitespace-nowrap font-mono text-[0.8125rem]">{t.name}</td>
                      <td className="text-ink-soft">{t.does}</td>
                      <td className="whitespace-nowrap"><Scope s={t.scope} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </section>

          <section id="rest" className="!mt-16 space-y-5">
            <h2>API REST</h2>
            <p>As mesmas chaves e os mesmos escopos valem para a API REST. As respostas são em JSON.</p>
            <CodeBlock
              label="Perguntar ao agente"
              code={`curl -X POST "$FORWARD_URL/api/v1/ask" \\
  -H "Authorization: Bearer $FORWARD_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"question": "O que devo automatizar primeiro?"}'`}
            />
            <TableScroll>
              <table className="ledger min-w-[36rem]">
                <thead>
                  <tr>
                    <th>Endpoint</th>
                    <th>O que faz</th>
                    <th>Escopo</th>
                  </tr>
                </thead>
                <tbody>
                  {REST_ENDPOINTS.map((e) => (
                    <tr key={`${e.method} ${e.path}`}>
                      <td className="whitespace-nowrap font-mono text-[0.8125rem]">
                        {e.method} {e.path}
                      </td>
                      <td className="text-ink-soft">{e.does}</td>
                      <td className="whitespace-nowrap"><Scope s={e.scope} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </section>

          <section id="erros" className="!mt-16 space-y-5">
            <h2>Erros</h2>
            <TableScroll>
              <table className="ledger min-w-[28rem]">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>O que aconteceu</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["400", "O corpo do pedido é inválido."],
                    ["401", "A chave falta, é inválida ou expirou."],
                    ["402", "O teto mensal de gasto com IA foi atingido."],
                    ["403", "A chave não tem o escopo necessário."],
                    ["404", "O item não existe na sua organização."],
                  ].map(([c, d]) => (
                    <tr key={c}>
                      <td className="font-mono">{c}</td>
                      <td className="text-ink-soft">{d}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </section>
        </div>
      </Container>
    </>
  );
}
