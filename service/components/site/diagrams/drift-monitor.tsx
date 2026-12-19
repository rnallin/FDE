"use client";

import { useRef, useState } from "react";
import { BellRing } from "lucide-react";
import { driftOf, DRIFT_RULES } from "@/lib/monitoring/drift";
import { cn } from "@/lib/utils";
import { useFrame, useReducedMotion } from "../use-frame";

const N = 40;
const SAMPLE = 400;
const BASE = { value: 0.93, n: SAMPLE };
const FALL = 0.78;
const H = 300;
const y = (v: number) => 30 + ((1 - v) / 0.32) * (H - 60);
/** Steady start, the same on the server and in the browser. */
const START = Array.from({ length: N }, (_, i) => BASE.value + 0.012 * Math.sin(i * 1.7) * Math.cos(i * 0.6));

/** A live indicator judged by the same rule that runs in production. */
export function DriftMonitor() {
  const still = useReducedMotion();
  const [points, setPoints] = useState(START);
  const [falling, setFalling] = useState(false);
  const clock = useRef(0);
  const next = (list: number[], fall: boolean) => {
    const last = list[list.length - 1];
    const target = fall ? FALL : BASE.value;
    return [...list.slice(1), last + (target - last) * 0.22 + (Math.random() - 0.5) * 0.014];
  };
  const box = useFrame<HTMLDivElement>((dt) => {
    if ((clock.current += dt) < 0.32) return;
    clock.current = 0;
    setPoints(next(points, falling));
  }, still);

  const now = points[points.length - 1];
  const { status } = driftOf(BASE, { value: now, n: SAMPLE }, true);
  const alert = status === "worse";
  const x = (i: number) => (i / (N - 1)) * 960;
  const line = points.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");

  return (
    <div ref={box} className="grid items-center gap-8 lg:grid-cols-[1.7fr_1fr]">
      <div className="relative">
        <svg viewBox={`0 0 1000 ${H}`} className="w-full overflow-visible" role="img" aria-label="Acerto do agente ao longo do tempo, com a faixa normal em volta da última auditoria">
          <rect x="0" width="960" y={y(BASE.value + DRIFT_RULES.minChange)} height={y(BASE.value - DRIFT_RULES.minChange) - y(BASE.value + DRIFT_RULES.minChange)} fill="var(--color-agent)" opacity="0.09" />
          <line x1="0" x2="960" y1={y(BASE.value)} y2={y(BASE.value)} stroke="var(--color-agent)" strokeDasharray="3 8" opacity="0.6" />
          <path d={`${line}L960,${H}L0,${H}Z`} fill={alert ? "var(--color-heat)" : "var(--color-agent)"} opacity="0.08" />
          <path d={line} fill="none" stroke={alert ? "var(--color-heat)" : "var(--color-agent)"} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
          <circle cx="960" cy={y(now)} r="20" fill={alert ? "var(--color-heat)" : "var(--color-agent)"} opacity="0.25" className="breathe" />
          <circle cx="960" cy={y(now)} r="8" fill={alert ? "var(--color-heat)" : "var(--color-agent)"} />
        </svg>
        <p className="mt-2 text-sm text-ink-mute">Simulação. A faixa é o que conta como normal desde a última auditoria.</p>
      </div>
      <div>
        <p className={cn("text-6xl font-bold tabular-nums tracking-[-0.04em] transition-colors sm:text-7xl", alert && "text-heat")}>
          {Math.round(now * 100)}%
        </p>
        <p className="mt-1 text-ink-soft">de acerto do agente, simulado</p>
        <div
          role="status"
          className={cn(
            "mt-6 flex min-h-14 items-center gap-3 rounded-2xl border px-5 py-3 transition-colors duration-500",
            alert ? "border-heat text-ink" : "border-rule text-ink-mute",
          )}
        >
          <BellRing className={cn("h-5 w-5 shrink-0", alert && "text-heat")} aria-hidden />
          {alert ? "Alerta enviado: o acerto caiu" : "Dentro do normal"}
        </div>
        <button
          type="button"
          onClick={() => {
            setFalling(!falling);
            if (still) {
              let list = points;
              for (let i = 0; i < N; i++) list = next(list, !falling);
              setPoints(list);
            }
          }}
          className="mt-5 min-h-12 rounded-full border border-ink/25 px-6 font-semibold hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {falling ? "Corrigir" : "Provocar uma queda"}
        </button>
      </div>
    </div>
  );
}
