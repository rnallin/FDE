"use client";

import { useState } from "react";
import Link from "next/link";

export function Outcomes() {
  const items = [
    {
      title: "Mapa da Operação em dias",
      pain: "“Não sabemos onde o tempo e o dinheiro vazam; o processo real ≠ o processo do wiki.”",
      deliver:
        "Conecta nos sistemas, mapeia processos reais, loops e gargalos; classifica cada etapa em 4 buckets e ranqueia oportunidades em R$.",
      metric:
        "Exemplo ilustrativo (kit FDE): processo de cotação com 7 etapas no papel — 20 na prática, com 7 loops de retrabalho.",
    },
    {
      title: "Automação em produção com governança",
      pain: "“Pilotos de IA não chegam em produção; segurança e jurídico travam.”",
      deliver:
        "Agentes que agem dentro dos seus sistemas via MCP/API com RBAC, PII redigida, aprovação humana durável e audit log.",
      metric:
        "Exemplo ilustrativo (kit FDE): contas a pagar — custo por fatura de R$31 → R$6 com automação de etapas mecânicas.",
    },
    {
      title: "ROI comprovado",
      pain: "“Gastamos com IA e não sabemos o retorno.”",
      deliver:
        "Evals sobre dados reais antes do go-live + dashboard de tempo economizado, custo por departamento e straight-through.",
      metric:
        "Exemplo ilustrativo (kit FDE): 94% de acerto ≠ pronto para produção — entregamos fila auditável, não oráculo.",
    },
  ];
  return (
    <section className="border-t border-white/10 bg-[#0e1319] py-24">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-4xl font-bold tracking-tight text-white">
          Os 3 resultados que você compra
        </h2>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {items.map((o, i) => (
            <div
              key={o.title}
              className="rounded-2xl border border-white/10 bg-[#11161d] p-7 transition hover:border-lime-300/40"
            >
              <span className="text-sm font-bold text-lime-300">0{i + 1}</span>
              <h3 className="mt-3 text-xl font-semibold text-white">{o.title}</h3>
              <p className="mt-3 text-sm italic text-neutral-500">
                A dor: {o.pain}
              </p>
              <p className="mt-3 text-sm text-neutral-300">{o.deliver}</p>
              <p className="mt-4 border-t border-white/10 pt-4 text-xs text-neutral-500">
                {o.metric}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const CODE_TABS = [
  {
    name: "MCP (Claude / Cursor)",
    code: `{
  "mcpServers": {
    "forward": {
      "url": "https://app.forward.dev/api/mcp",
      "headers": { "Authorization": "Bearer fwd_…" }
    }
  }
}`,
  },
  {
    name: "REST",
    code: `curl https://app.forward.dev/api/v1/overview \\
  -H "Authorization: Bearer fwd_…"`,
  },
  {
    name: "ask_fde",
    code: `curl -X POST https://app.forward.dev/api/v1/ask \\
  -H "Authorization: Bearer fwd_…" \\
  -H "content-type: application/json" \\
  -d '{"question": "O que devo automatizar primeiro?"}'`,
  },
];

const MCP_TOOLS = [
  "get_operation_overview",
  "list_opportunities",
  "get_operating_graph",
  "get_run",
  "list_pending_approvals",
  "ask_fde",
  "get_ai_inventory",
  "list_policies",
  "start_audit",
];

export function DevSection() {
  const [tab, setTab] = useState(0);
  return (
    <section id="docs" className="mx-auto max-w-7xl px-6 py-24">
      <h2 className="text-4xl font-bold tracking-tight text-white">
        Plugue via MCP ou API
      </h2>
      <p className="mt-4 max-w-2xl text-neutral-400">
        Use seu AI FDE dentro do Claude, Cursor ou Copilot — ou chame a REST API
        com chaves por organização. Decisões de aprovação nunca são expostas via
        MCP: um humano decide no console.
      </p>
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d1117]">
          <div className="flex border-b border-white/10">
            {CODE_TABS.map((t, i) => (
              <button
                key={t.name}
                onClick={() => setTab(i)}
                className={`px-4 py-2 text-xs font-medium ${
                  i === tab ? "bg-white/5 text-lime-300" : "text-neutral-500"
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-6 text-neutral-300">
            {CODE_TABS[tab].code}
          </pre>
        </div>
        <div>
          <p className="text-sm font-medium text-neutral-300">
            Tools expostas via MCP
          </p>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {MCP_TOOLS.map((t) => (
              <li
                key={t}
                className="rounded-lg border border-white/10 px-3 py-2 font-mono text-xs text-neutral-400"
              >
                {t}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function ServiceCards() {
  const plans = [
    {
      name: "Diagnóstico",
      time: "4 semanas",
      items: [
        "Mapa da operação completo",
        "Oportunidades ranqueadas em R$",
        "Relatório de auditoria",
      ],
    },
    {
      name: "Deploy assistido",
      time: "primeira automação",
      items: [
        "Agente em produção com evals",
        "Approval gates configurados",
        "Handoff com FDE humano",
      ],
    },
    {
      name: "Assinatura",
      time: "contínuo",
      items: [
        "Agente always-on + ROI dashboard",
        "Revisões trimestrais",
        "Expansão do backlog de automações",
      ],
    },
  ];
  return (
    <section id="precos" className="border-t border-white/10 bg-[#0e1319] py-24">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-4xl font-bold tracking-tight text-white">
          Serviço + produto
        </h2>
        <p className="mt-4 max-w-2xl text-neutral-400">
          Um FDE humano acompanha o kickoff, valida o mapa e aprova o primeiro
          deploy — o agente faz o volume, o humano dá a responsabilidade.
        </p>
        <ol className="mt-10 grid gap-4 border-y border-white/10 py-6 sm:grid-cols-4">
          {[
            "Auditoria de oportunidades",
            "Arquitetura do processo",
            "Deploy em produção — sem migração, na sua nuvem ou na nossa, com seus modelos",
            "Otimização contínua",
          ].map((s, i) => (
            <li key={s} className="text-sm text-neutral-400">
              <span className="mr-2 font-bold text-lime-300">{i + 1}.</span>
              {s}
            </li>
          ))}
        </ol>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {plans.map((p) => (
            <div
              key={p.name}
              className="rounded-2xl border border-white/10 bg-[#11161d] p-7"
            >
              <p className="text-xs uppercase tracking-wide text-neutral-500">
                {p.time}
              </p>
              <h3 className="mt-2 text-xl font-semibold text-white">{p.name}</h3>
              <ul className="mt-4 space-y-2 text-sm text-neutral-400">
                {p.items.map((i) => (
                  <li key={i}>· {i}</li>
                ))}
              </ul>
              <p className="mt-6 text-sm font-medium text-neutral-500">
                Sob consulta
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const SECURITY = [
  ["Policy-as-code", "Regras JSON por tenant: deny / require_approval / allow, avaliadas antes de cada ação (OPA/Rego no roadmap)."],
  ["Trilha de auditoria explicável", "Cada decisão do agente grava a razão em pt-BR — consultável e filtrável."],
  ["RBAC", "Papéis owner, admin, operator e viewer aplicados no servidor."],
  ["Humano no loop", "Aprovação durável persistida no banco; sem ela, nenhuma escrita acontece."],
  ["Proteção contra prompt injection", "Conteúdo de ferramentas e tickets é analisado; suspeitos vão para manual_review."],
  ["Inventário de IA", "Conectores, ferramentas, agentes, chaves e eventos de segurança num só painel."],
];

const BADGES = [
  ["LGPD", "pronto"],
  ["SOC 2", "roadmap"],
  ["ISO 27001", "roadmap"],
];

export function Security() {
  return (
    <section id="seguranca" className="mx-auto max-w-7xl px-6 py-24">
      <h2 className="text-4xl font-bold tracking-tight text-white">
        Segurança e governança
      </h2>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {SECURITY.map(([t, d]) => (
          <div
            key={t}
            className="rounded-2xl border border-white/10 bg-[#11161d] p-6"
          >
            <h3 className="font-semibold text-lime-300">{t}</h3>
            <p className="mt-2 text-sm text-neutral-400">{d}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-3">
        {BADGES.map(([b, s]) => (
          <span
            key={b}
            className="rounded-full border border-white/15 px-3 py-1 text-xs text-neutral-300"
          >
            {b} — <span className="text-lime-300">{s}</span>
          </span>
        ))}
      </div>
      <p className="mt-8 text-sm text-neutral-500">
        Deploy em SaaS, na sua nuvem ou on-prem (roadmap enterprise).
      </p>
    </section>
  );
}

export function Autonomy() {
  const levels = [
    {
      l: "L1",
      title: "Lista permitida",
      desc: "Sem decisões em runtime — só executa as ferramentas de escrita pré-aprovadas na allowlist; qualquer outra é negada.",
    },
    {
      l: "L2",
      title: "Aprovação humana (padrão)",
      desc: "Toda escrita cria uma aprovação durável e para o agente até um humano decidir no console.",
    },
    {
      l: "L3",
      title: "Autônomo com políticas",
      desc: "Age sozinho dentro das políticas — liberado só com eval pass^k ≥ 0.95 e risco não-alto.",
    },
  ];
  return (
    <section className="border-t border-white/10 bg-[#0e1319] py-24">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-4xl font-bold tracking-tight text-white">
          Autonomia baseada em risco
        </h2>
        <div className="mt-12 grid gap-6 md:grid-cols-3">
          {levels.map((x) => (
            <div
              key={x.l}
              className="rounded-2xl border border-white/10 bg-[#11161d] p-7"
            >
              <p className="text-3xl font-bold text-lime-300">{x.l}</p>
              <h3 className="mt-2 text-lg font-semibold text-white">
                {x.title}
              </h3>
              <p className="mt-3 text-sm text-neutral-400">{x.desc}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-sm text-neutral-500">
          Em todos os níveis: políticas automáticas, aprovações e trilha de
          auditoria.
        </p>
      </div>
    </section>
  );
}

export function LearningLoop() {
  return (
    <section className="mx-auto max-w-7xl px-6 py-24">
      <div className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <h2 className="text-4xl font-bold tracking-tight text-white">
            Fica mais inteligente a cada ciclo
          </h2>
          <p className="mt-4 text-neutral-400">
            Rejeições, falhas de eval, expirações e bloqueios de política viram
            aprendizados persistentes — o próximo ciclo já considera o que
            aconteceu antes.
          </p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#11161d] p-6 font-mono text-xs leading-7 text-neutral-400">
          <p>execuções · evals · aprovações · custos</p>
          <p className="text-lime-300">{"        ↓"}</p>
          <p className="text-white">Operating Graph + aprendizados</p>
          <p className="text-lime-300">{"        ↓"}</p>
          <p>recomendações melhores a cada run</p>
        </div>
      </div>
    </section>
  );
}

export function Departments() {
  const packs = [
    ["Finanças", "exceções de AP · conciliação · fechamento · caixa"],
    ["Receita & RevOps", "deal desk · higiene de CRM · forecast · questionários"],
    ["Operações & Logística", "exceções · pedidos urgentes · scorecard de fornecedores"],
    ["Suporte", "triagem · roteamento · respostas sugeridas"],
    ["Compliance & Risco", "prazos regulatórios · documentação · exceções"],
    ["Compras", "onboarding de fornecedor · aprovações · gasto fora de contrato"],
  ];
  return (
    <section className="border-t border-white/10 bg-[#0e1319] py-24">
      <div className="mx-auto max-w-7xl px-6">
        <h2 className="text-4xl font-bold tracking-tight text-white">
          Onde nossos agentes trabalham
        </h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {packs.map(([t, d]) => (
            <div
              key={t}
              className="rounded-2xl border border-white/10 bg-[#11161d] p-6 transition hover:border-lime-300/40"
            >
              <h3 className="font-semibold text-white">{t}</h3>
              <p className="mt-2 text-sm text-neutral-400">{d}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-sm text-neutral-500">
          …e centenas de outros fluxos sob medida, descobertos no diagnóstico.
        </p>
      </div>
    </section>
  );
}

export function Faq() {
  const items = [
    [
      "Quanto tempo do meu time?",
      "Menos de 20 horas no total — o Forward faz o volume; seu time responde o briefing, aprova planos e valida resultados.",
    ],
    [
      "Precisamos migrar de sistema?",
      "Não. O Forward se conecta ao que você já usa via MCP, API, Postgres ou planilha — read-only por padrão.",
    ],
    [
      "Podemos usar nossos próprios modelos/contratos?",
      "Sim — BYO model: sua chave Anthropic/OpenAI (ou contrato com os labs) tem precedência, criptografada por tenant.",
    ],
    [
      "Quanto tempo até produção?",
      "Meta: 4–8 semanas do diagnóstico ao primeiro agente em produção — depende dos sistemas envolvidos.",
    ],
  ];
  return (
    <section className="mx-auto max-w-3xl px-6 py-24">
      <h2 className="text-4xl font-bold tracking-tight text-white">FAQ</h2>
      <div className="mt-8 divide-y divide-white/10">
        {items.map(([q, a]) => (
          <details key={q} className="group py-4">
            <summary className="cursor-pointer font-medium text-white">
              {q}
            </summary>
            <p className="mt-2 text-sm text-neutral-400">{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function StatsBand() {
  const stats = [
    ["8", "etapas no loop de auditoria"],
    ["4", "buckets por etapa do processo"],
    ["0", "ações de escrita sem aprovação"],
    ["100%", "das chamadas ao modelo com PII redigida"],
  ];
  return (
    <section className="border-y border-white/10 bg-[#0e1319] py-16">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-8 px-6 lg:grid-cols-4">
        {stats.map(([v, l]) => (
          <div key={l} className="text-center">
            <p className="text-5xl font-bold text-lime-300">{v}</p>
            <p className="mt-2 text-sm text-neutral-400">{l}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function FinalCta() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <>
      <section className="mx-auto max-w-7xl px-6 py-24 text-center">
        <h2 className="text-4xl font-bold tracking-tight text-white">
          Contrate seu AI FDE
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-neutral-400">
          Diagnóstico em semanas, automação com governança, ROI em reais.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link
            href="/signup"
            className="rounded-lg bg-lime-300 px-6 py-3 font-semibold text-neutral-900 transition hover:bg-lime-200"
          >
            Começar agora
          </Link>
          <Link
            href="/agendar"
            className="rounded-lg border border-white/20 px-6 py-3 font-semibold text-white transition hover:border-white/40"
          >
            Agendar diagnóstico
          </Link>
          <Link
            href="/demo"
            className="rounded-lg border border-white/20 px-6 py-3 font-semibold text-white transition hover:border-white/40"
          >
            Ver demo
          </Link>
        </div>
      </section>
      <footer className="border-t border-white/10 py-14">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 md:grid-cols-4">
          <div>
            <p className="font-bold text-white">Forward</p>
            <p className="mt-2 flex items-center gap-2 text-xs text-neutral-500">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Todos os sistemas operacionais
            </p>
          </div>
          {[
            ["Produto", ["Mapa da Operação", "Operating Graph", "Agentes", "Evals"]],
            ["Recursos", ["Conectores MCP/API", "REST API", "Servidor MCP", "Audit log"]],
            ["Empresa", ["Serviço FDE", "Diagnóstico", "Contato"]],
          ].map(([t, items]) => (
            <div key={String(t)}>
              <p className="text-sm font-semibold text-neutral-300">{t}</p>
              <ul className="mt-3 space-y-2 text-sm text-neutral-500">
                {(items as string[]).map((i) => (
                  <li key={i}>{i}</li>
                ))}
              </ul>
            </div>
          ))}
          <div className="md:col-span-4">
            <form
              className="flex max-w-sm gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
                setEmail("");
                setTimeout(() => setSent(false), 3000);
              }}
            >
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
                placeholder="seu@email.com"
                className="h-9 flex-1 rounded-lg border border-white/15 bg-transparent px-3 text-sm text-white placeholder:text-neutral-600"
              />
              <button className="rounded-lg border border-white/20 px-4 text-sm text-white hover:border-white/40">
                Assinar
              </button>
            </form>
            {sent && (
              <p className="mt-2 text-xs text-lime-300">Inscrição recebida!</p>
            )}
            <p className="mt-6 text-xs text-neutral-600">
              © 2026 Forward — AI Forward Deployed Engineer.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
