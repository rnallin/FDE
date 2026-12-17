"use client";

import { useEffect, useRef, useState } from "react";

interface Tab {
  title: string;
  desc: string;
  bullets: Array<[string, string]>;
  chips: string[];
  mock: string;
}

const TABS: Tab[] = [
  {
    title: "Descobrir",
    desc: "O agente faz o inventário da sua operação.",
    bullets: [
      ["Conecta", "ERP, CRM e planilhas via MCP ou API"],
      ["Resume", "briefing + snapshot com o modelo (PII redigida antes)"],
      ["Aponta", "suspeitas de gargalo a partir dos loops reais"],
    ],
    chips: ["Conectores", "Briefing"],
    mock: "snapshot → sistemas, processos, datasets",
  },
  {
    title: "Mapear",
    desc: "Cada etapa vira nó no Operating Graph.",
    bullets: [
      ["Desenha", "processos, etapas, sistemas, papéis e dados"],
      ["Conta", "loops de retrabalho e minutos por etapa"],
      ["Classifica", "cada etapa em 4 buckets: eliminar, código, agente, humano"],
    ],
    chips: ["Grafo", "Processos"],
    mock: "grafo → 20 etapas reais, 7 loops",
  },
  {
    title: "Priorizar",
    desc: "Oportunidades ranqueadas em reais, não em hype.",
    bullets: [
      ["Calcula", "horas/mês por processo × custo/hora"],
      ["Ranqueia", "por valor sobre esforço (S/M/L)"],
      ["Vincula", "processos com dados rotulados a automações prontas"],
    ],
    chips: ["Oportunidades", "R$/mês"],
    mock: "tabela → título, bucket, h/mês, R$/mês",
  },
  {
    title: "Validar",
    desc: "Nada sobe sem eval sobre seus dados reais.",
    bullets: [
      ["Monta", "eval set a partir dos dados rotulados do cliente"],
      ["Roda", "a automação k vezes: pass rate e pass@k"],
      ["Bloqueia", "deploy se pass rate < 90% — vai para revisão"],
    ],
    chips: ["Evals", "pass@k"],
    mock: "eval → pass rate 100%, pass@3 100%",
  },
  {
    title: "Implantar",
    desc: "Deploy gradual, sempre com aprovação humana.",
    bullets: [
      ["Pausa", "o run em approval gates duráveis (plano e deploy)"],
      ["Sobe", "o agente em sombra antes de ativar"],
      ["Observa", "itens reais processados e minutos economizados"],
    ],
    chips: ["Aprovações", "Agentes"],
    mock: "gate → aprovar deploy → agente ativo",
  },
  {
    title: "Governar",
    desc: "Controle total depois do go-live.",
    bullets: [
      ["Registra", "cada ação do agente no audit log"],
      ["Aplica", "RBAC por papel e read-only por padrão"],
      ["Mede", "ROI por departamento e alerta de anomalias de custo"],
    ],
    chips: ["Audit log", "ROI", "RBAC"],
    mock: "audit → trilha completa por decisão",
  },
];

export function Lifecycle() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (paused) return;
    timer.current = setInterval(() => setActive((a) => (a + 1) % TABS.length), 6000);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [paused]);

  const tab = TABS[active];
  return (
    <section id="como-funciona" className="mx-auto max-w-7xl px-6 py-24">
      <h2 className="text-4xl font-bold tracking-tight text-white">
        O ciclo de vida do seu AI FDE
      </h2>
      <div
        className="mt-10"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
      >
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-4">
          {TABS.map((t, i) => (
            <button
              key={t.title}
              onClick={() => setActive(i)}
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                i === active
                  ? "bg-lime-300 text-neutral-900"
                  : "text-neutral-400 hover:text-white"
              }`}
            >
              <span className="mr-2 opacity-60">{i + 1}</span>
              {t.title}
            </button>
          ))}
        </div>
        <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
          <div>
            <p className="text-xl text-neutral-300">{tab.desc}</p>
            <ul className="mt-6 space-y-3">
              {tab.bullets.map(([verb, rest]) => (
                <li key={verb} className="text-neutral-400">
                  <strong className="text-white">{verb}</strong> {rest}
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap gap-2">
              {tab.chips.map((c) => (
                <span
                  key={c}
                  className="rounded-full border border-white/15 px-3 py-1 text-xs text-neutral-300"
                >
                  {c}
                </span>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-center rounded-2xl border border-white/10 bg-[#11161d] p-8">
            <code className="text-center font-mono text-sm text-lime-300">
              {tab.mock}
            </code>
          </div>
        </div>
      </div>
    </section>
  );
}
