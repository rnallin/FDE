"use client";

import { useState } from "react";
import type { ReportProblem } from "@/lib/content/research";
import { brlShort, pct } from "@/lib/format";
import { Segmented } from "../segmented";

export type OrbProblem = Pick<ReportProblem, "id" | "title" | "evidence" | "costBrl"> & {
  typical: ReportProblem["costBrl"] | null;
  /** The typical value is not settled yet: say so next to it. */
  provisional: boolean;
  /** Share of the total cost held by the five largest companies. */
  top5: number;
};
const VIEWS = [
  ["typical", "Empresa típica"],
  ["costBrl", "Média"],
] as const;
const R = 168;

/**
 * Annual cost of each problem. The area of each circle is proportional to the
 * value, on one scale for both views: solid is the base scenario, the rings
 * are the conservative and optimistic ones.
 */
export function CostOrbs({ problems, sample }: { problems: OrbProblem[]; sample: string | null }) {
  const known = problems.every((p) => p.typical);
  const [view, setView] = useState<(typeof VIEWS)[number][0]>(known ? "typical" : "costBrl");
  const top = Math.max(...problems.map((p) => p.costBrl.optimistic));
  const shares = problems.map((p) => p.top5);
  const r = (v: number) => R * Math.sqrt(Math.max(0, v) / top);
  return (
    <div>
      {known && <Segmented label="Qual custo mostrar" options={VIEWS} value={view} onChange={setView} />}
      <ul className="mt-8 grid gap-x-8 gap-y-4 md:grid-cols-3">
        {problems.map((p, i) => {
          const v = p[view] ?? p.costBrl;
          return (
            <li key={p.id} className="grid grid-cols-[7.5rem_1fr] items-center gap-5 md:block">
              <svg viewBox="0 0 360 360" aria-hidden className="w-full">
                <defs>
                  <radialGradient id={`orb-${p.id}`} cx="0.38" cy="0.34" r="0.8">
                    <stop offset="0" stopColor="#ffd9a3" />
                    <stop offset="0.35" stopColor="#ff7a45" />
                    <stop offset="1" stopColor="#a01c12" />
                  </radialGradient>
                </defs>
                <circle cx="180" cy="180" r={r(v.optimistic)} fill="var(--color-heat)" opacity="0.1" className="transition-[r] duration-1000 ease-[cubic-bezier(.7,0,.2,1)]" />
                <circle cx="180" cy="180" r={r(v.optimistic)} fill="none" stroke="var(--color-heat)" strokeWidth="2" strokeDasharray="2 7" className="transition-[r] duration-1000 ease-[cubic-bezier(.7,0,.2,1)]" />
                <circle cx="180" cy="180" r={r(v.base)} fill={`url(#orb-${p.id})`} className="transition-[r] duration-1000 ease-[cubic-bezier(.7,0,.2,1)]" style={{ transitionDelay: `${i * 80}ms` }} />
                <circle cx="180" cy="180" r={r(v.conservative)} fill="none" stroke="#1d0609" strokeWidth="3" className="transition-[r] duration-1000 ease-[cubic-bezier(.7,0,.2,1)]" />
              </svg>
              <div className="md:text-center">
                <p className="text-4xl font-bold tracking-[-0.035em] sm:text-5xl">{brlShort(v.base)}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {brlShort(v.conservative)} a {brlShort(v.optimistic)} por ano
                </p>
                <h3 className="mt-3 text-lg font-semibold leading-snug">
                  {p.title}
                  {p.evidence === "indication" && <span className="font-normal text-ink-soft"> (indício)</span>}
                </h3>
                {view === "typical" && p.provisional && (
                  <p className="mt-1 text-sm text-heat">Provisório: saltou em 2025, com amostra menor</p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-soft" aria-hidden>
        {[
          ["conservador", "border-2 border-ground bg-[#ff7a45]"],
          ["base", "bg-gradient-to-br from-[#ffd9a3] to-[#a01c12]"],
          ["otimista", "border-2 border-dotted border-heat"],
        ].map(([name, look]) => (
          <span key={name} className="inline-flex items-center gap-2">
            <span className={`h-3.5 w-3.5 rounded-full ${look}`} />
            {name}
          </span>
        ))}
      </p>
      <p aria-live="polite" className="mt-4 max-w-[78ch] text-sm leading-relaxed text-ink-soft">
        {view === "typical"
          ? `Empresa típica é a mediana${sample ? ` de ${sample} companhias abertas de porte médio` : ""}. No cenário conservador ela já está na meta, por isso a faixa começa em zero.`
          : `Média${sample ? ` de ${sample} companhias abertas de porte médio` : ""}. Poucas puxam o valor: as cinco maiores respondem por ${pct(Math.min(...shares), 0)} a ${pct(Math.max(...shares), 0)} do custo.`}{" "}
        Elas não são empresas médias de capital fechado: use como referência, não como diagnóstico.
      </p>
    </div>
  );
}
