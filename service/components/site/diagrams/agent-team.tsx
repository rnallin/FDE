"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

interface Node {
  id: string;
  name: string;
  what: string;
}
const HUB: Node = { id: "fde-auditor", name: "Auditor", what: "Conduz a auditoria, do arquivo ao relatório, e chama os especialistas." };
const AGENTS: Node[] = [
  { id: "finance-ops-auditor", name: "Finanças", what: "Examina contas a pagar, contas a receber, fechamento e fiscal." },
  { id: "roi-analyst", name: "Retorno", what: "Confere cada valor em reais antes da entrega." },
  { id: "sales-coach-auditor", name: "Vendas", what: "Avalia reuniões e aponta o que treinar." },
];
const SKILLS: Node[] = [
  { id: "fde-audit", name: "Auditoria", what: "O ciclo inteiro e as regras de evidência." },
  { id: "accounting-close-audit", name: "Fechamento contábil", what: "Fechamento, contas a pagar e a receber, conciliação e reforma tributária." },
  { id: "bottleneck-costing", name: "Custo do gargalo", what: "Horas, retrabalho e capital parado em reais, com faixa." },
  { id: "roi-multiplier", name: "ROI e payback", what: "Retorno e payback em três cenários." },
  { id: "sales-call-audit", name: "Reunião de vendas", what: "Notas por SPIN e MEDDPICC." },
  { id: "state-of-work-report", name: "Relatório", what: "State of Work, com fontes e premissas." },
];
/** Who calls whom, as written in plugin/agents. */
const LINKS: Array<[string, string]> = [
  ["fde-auditor", "finance-ops-auditor"],
  ["fde-auditor", "roi-analyst"],
  ["fde-auditor", "sales-coach-auditor"],
  ["fde-auditor", "fde-audit"],
  ["fde-auditor", "state-of-work-report"],
  ["finance-ops-auditor", "accounting-close-audit"],
  ["finance-ops-auditor", "bottleneck-costing"],
  ["roi-analyst", "bottleneck-costing"],
  ["roi-analyst", "roi-multiplier"],
  ["sales-coach-auditor", "sales-call-audit"],
  ["sales-coach-auditor", "bottleneck-costing"],
];
const ALL = [HUB, ...AGENTS, ...SKILLS];
/** Column edges, in % of the width, shared by the grid and the lines. */
const COL = { hub: 20, agent: [36, 58], skill: 74 } as const;
const place = (id: string): { in: number; out: number; y: number } => {
  if (id === HUB.id) return { in: 0, out: COL.hub, y: 50 };
  const a = AGENTS.findIndex((n) => n.id === id);
  if (a !== -1) return { in: COL.agent[0], out: COL.agent[1], y: ((a + 0.5) / AGENTS.length) * 100 };
  const s = SKILLS.findIndex((n) => n.id === id);
  return { in: COL.skill, out: 100, y: ((s + 0.5) / SKILLS.length) * 100 };
};
const curve = ([from, to]: [string, string]) => {
  const a = place(from);
  const b = place(to);
  // From the lead straight to a skill: go around the specialists, not behind them.
  if (from === HUB.id && b.in === COL.skill) {
    const y = b.y < 50 ? 3 : 97;
    const [left, right] = COL.agent;
    return `M${a.out},${a.y}C${a.out + 9},${a.y} ${left - 8},${y} ${left + 2},${y}L${right},${y}C${right + 8},${y} ${b.in - 8},${b.y} ${b.in},${b.y}`;
  }
  const mid = (b.in - a.out) / 2;
  return `M${a.out},${a.y}C${a.out + mid},${a.y} ${b.in - mid},${b.y} ${b.in},${b.y}`;
};
/** Everything upstream and downstream of one node. */
const reach = (id: string) => {
  const seen = new Set([id]);
  const walk = (at: string, from: 0 | 1) =>
    LINKS.forEach((l) => {
      if (l[from] === at) {
        seen.add(l[1 - from]);
        walk(l[1 - from], from);
      }
    });
  walk(id, 0);
  walk(id, 1);
  return seen;
};

/** The plugin's agents and the skills each one uses. Pick one to follow its path. */
export function AgentTeam() {
  const [pick, setPick] = useState(HUB.id);
  const lit = reach(pick);
  const chosen = ALL.find((n) => n.id === pick)!;
  const button = (n: Node, kind: "agent" | "skill") => {
    const on = lit.has(n.id);
    return (
      <button
        key={n.id}
        type="button"
        aria-pressed={n.id === pick}
        onClick={() => setPick(n.id)}
        onPointerEnter={(e) => e.pointerType === "mouse" && setPick(n.id)}
        className={cn(
          "relative z-10 min-h-14 w-full border bg-panel px-4 py-2.5 text-left transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          kind === "agent" ? "rounded-full px-6" : "rounded-xl",
          on ? "border-agent/70 text-ink" : "border-rule text-ink-mute",
          n.id === pick && "bg-agent text-ground shadow-[0_0_44px_rgb(255_203_135/0.35)]",
        )}
      >
        <span className="block font-semibold leading-tight">{n.name}</span>
        <span className={cn("block truncate font-mono text-xs", n.id === pick ? "text-ground/75" : "text-ink-mute")}>{n.id}</span>
      </button>
    );
  };
  return (
    <div>
      <div className="relative grid gap-3 lg:h-[31rem] lg:gap-0">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="absolute inset-0 hidden h-full w-full lg:block">
          {LINKS.map((l) => {
            const on = lit.has(l[0]) && lit.has(l[1]);
            return (
              <g key={l.join()} fill="none">
                <path d={curve(l)} stroke={on ? "var(--color-agent)" : "var(--color-rule)"} strokeWidth="1.5" opacity={on ? 0.45 : 1} vectorEffect="non-scaling-stroke" />
                {on && <path d={curve(l)} stroke="var(--color-agent)" strokeWidth="3" vectorEffect="non-scaling-stroke" className="flow" />}
              </g>
            );
          })}
        </svg>
        <div className="flex items-center lg:absolute lg:inset-y-0 lg:left-0 lg:w-[20%]">{button(HUB, "agent")}</div>
        <div className="grid gap-3 max-lg:pl-5 lg:absolute lg:inset-y-0 lg:left-[36%] lg:w-[22%] lg:grid-rows-3 lg:items-center lg:gap-0">
          {AGENTS.map((n) => button(n, "agent"))}
        </div>
        <div className="grid gap-3 max-lg:pl-10 sm:max-lg:grid-cols-2 lg:absolute lg:inset-y-0 lg:left-[74%] lg:w-[26%] lg:grid-rows-6 lg:items-center lg:gap-0">
          {SKILLS.map((n) => button(n, "skill"))}
        </div>
      </div>
      <p aria-live="polite" className="mt-8 min-h-16 max-w-[40ch] text-balance text-xl font-semibold leading-snug">
        {chosen.what}
      </p>
    </div>
  );
}
