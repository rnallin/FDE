"use client";

import { useId, useState } from "react";
import { costModel } from "@/lib/roi/scenarios";
import { brl, brlShort, int } from "@/lib/format";

/** Forward's premise for the uncertainty of a time estimate, as in the product. */
const SPREAD = 0.2;

function Slider({
  label,
  value,
  min,
  max,
  step,
  show,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  show: string;
  onChange: (v: number) => void;
}) {
  const id = useId();
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-ink-soft">
          {label}
        </label>
        <output htmlFor={id} className="text-2xl font-bold tracking-[-0.02em]">
          {show}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="site-range focus-visible:outline-2 focus-visible:outline-accent"
        style={{ "--fill": `${((value - min) / (max - min)) * 100}%` } as React.CSSProperties}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

/** Bottleneck cost of one process, with the same formula the product uses. */
export function CostSliders({ hourlyBrl, hourlySource }: { hourlyBrl: number; hourlySource: string }) {
  const [volume, setVolume] = useState(1000);
  const [minutes, setMinutes] = useState(15);
  const [share, setShare] = useState(50);
  const cost = (part: number) => {
    const m = minutes * part;
    return costModel([
      {
        id: "processo",
        type: "labor",
        params: {
          volume_per_month: volume,
          minutes_per_unit: { conservative: m * (1 - SPREAD), base: m, optimistic: m * (1 + SPREAD) },
          hourly_cost_brl: hourlyBrl,
        },
      },
    ]).totalAnnualCostBrl;
  };
  const all = cost(1);
  const part = cost(share / 100);
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.15fr]">
      <div className="space-y-6">
        <Slider label="Itens por mês" value={volume} min={100} max={10000} step={100} show={int(volume)} onChange={setVolume} />
        <Slider label="Minutos por item" value={minutes} min={1} max={120} step={1} show={`${minutes} min`} onChange={setMinutes} />
        <Slider label="Parte que pode mudar de mãos" value={share} min={0} max={80} step={5} show={`${share}%`} onChange={setShare} />
        <p className="text-sm text-ink-mute">Valores de partida ilustrativos. Use os seus.</p>
      </div>
      <div>
        <div className="relative overflow-hidden rounded-3xl border border-rule bg-panel p-7 sm:p-9">
          <div
            aria-hidden
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#8f1f10] via-[#c93a1c]/70 to-[#ff7a45]/30 transition-[height] duration-500"
            style={{ height: `${share}%` }}
          />
          <div className="relative flex min-h-72 flex-col justify-between gap-10">
            <div>
              <p className="text-ink-soft">Custo do trabalho, por ano</p>
              <p className="mt-1 text-4xl font-bold tracking-[-0.035em] sm:text-5xl">{brlShort(all.base)}</p>
              <p className="mt-1 text-sm text-ink-soft">
                {brlShort(all.conservative)} a {brlShort(all.optimistic)}, com ±20% nos minutos
              </p>
            </div>
            <div aria-live="polite">
              <p>Custo endereçável, por ano</p>
              <p className="mt-1 text-5xl font-bold tracking-[-0.04em] sm:text-6xl">{brlShort(part.base)}</p>
              <p className="mt-1 text-sm">
                {brlShort(part.conservative)} a {brlShort(part.optimistic)}
              </p>
            </div>
          </div>
        </div>
        <details className="mt-4 text-sm text-ink-soft">
          <summary className="cursor-pointer font-semibold hover:text-ink">Não é economia. Veja as premissas</summary>
          <p className="mt-2 max-w-[60ch] leading-relaxed">
            Itens × minutos ÷ 60 × custo-hora × 12. Custo-hora de {brl(hourlyBrl, 2)}: {hourlySource}. A faixa
            é de ±20% nos minutos, premissa do Forward. A economia depende de quanto disso a empresa
            captura, menos o custo da solução. Retrabalho não entra: some à parte, quando medir.
          </p>
        </details>
      </div>
    </div>
  );
}
