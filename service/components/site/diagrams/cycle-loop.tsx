"use client";

import { useState } from "react";
import { CYCLE } from "@/lib/content/product";
import { cn } from "@/lib/utils";
import { useFrame, useReducedMotion } from "../use-frame";

/** Steps that stop until a person approves: Desenhar and Implantar. */
const GATES = [3, 5];
const A = 455;
const rad = (d: number) => (d * Math.PI) / 180;
/** Figure eight. The left lobe audits, the right lobe executes. */
const point = (deg: number) => {
  const [s, c] = [Math.sin(rad(deg)), Math.cos(rad(deg))];
  return { x: 500 + (A * c) / (1 + s * s), y: 190 + (A * 1.02 * s * c) / (1 + s * s) };
};
const DEG = [126, 162, 198, 234, 306, 342, 378, 414];
const r1 = (v: number) => Math.round(v * 10) / 10;
const NODES = DEG.map(point).map((p) => ({ x: r1(p.x), y: r1(p.y) }));
const curve = (flip: boolean) =>
  Array.from({ length: 145 }, (_, i) => {
    const p = point(90 + i * 2.5);
    const [x, y] = flip ? [p.y, p.x] : [p.x, p.y];
    return `${i ? "L" : "M"}${r1(x)},${r1(y)}`;
  }).join("");
const PATHS = { wide: curve(false), tall: curve(true) };

/** The eight-step cycle as a loop that keeps running until someone stops to read. */
export function CycleLoop() {
  const still = useReducedMotion();
  const [active, setActive] = useState(0);
  const [held, setHeld] = useState(false);
  const [clock, setClock] = useState(0);
  const box = useFrame<HTMLDivElement>((dt) => {
    const next = clock + dt;
    const wait = GATES.includes(active) ? 3.4 : 2.1;
    if (next < wait) return setClock(next);
    setClock(0);
    setActive((active + 1) % CYCLE.length);
  }, held || still);

  const gate = GATES.includes(active);
  const [name, what, out] = CYCLE[active];
  const Line = ({ d, id }: { d: string; id: string }) => (
    <>
      <defs>
        <linearGradient id={id} x1="0" x2="1" y1="0" y2="1">
          <stop offset="0.1" stopColor="var(--color-heat)" />
          <stop offset="0.9" stopColor="var(--color-agent)" />
        </linearGradient>
      </defs>
      <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="26" opacity="0.1" />
      <path d={d} fill="none" stroke={`url(#${id})`} strokeWidth="2.5" opacity="0.7" />
      <path d={d} fill="none" stroke="var(--color-ink)" strokeWidth="5" pathLength="720" className="flow flow-slow" />
    </>
  );

  return (
    <div ref={box} onPointerLeave={() => setHeld(false)}>
      <div className="relative mx-auto aspect-[380/1000] max-w-[17.5rem] sm:aspect-[1000/380] sm:max-w-none">
        <svg viewBox="0 0 1000 380" aria-hidden className="absolute inset-0 h-full w-full max-sm:hidden">
          <Line d={PATHS.wide} id="loop-wide" />
        </svg>
        <svg viewBox="0 0 380 1000" aria-hidden className="absolute inset-0 h-full w-full sm:hidden">
          <Line d={PATHS.tall} id="loop-tall" />
        </svg>
        {CYCLE.map(([label], i) => {
          const on = i === active;
          const human = GATES.includes(i);
          return (
            <button
              key={label}
              type="button"
              aria-pressed={on}
              onClick={() => {
                setActive(i);
                setClock(0);
                setHeld(true);
              }}
              onPointerEnter={(e) => {
                if (e.pointerType !== "mouse") return;
                setActive(i);
                setClock(0);
                setHeld(true);
              }}
              style={
                {
                  "--x": `${NODES[i].x / 10}%`,
                  "--y": `${NODES[i].y / 3.8}%`,
                  "--tx": `${NODES[i].y / 3.8}%`,
                  "--ty": `${NODES[i].x / 10}%`,
                } as React.CSSProperties
              }
              className="group absolute left-(--tx) top-(--ty) -translate-x-1/2 -translate-y-1/2 focus-visible:outline-none sm:left-(--x) sm:top-(--y)"
            >
              <span
                className={cn(
                  "block whitespace-nowrap rounded-full border bg-ground px-3 py-2.5 text-sm font-semibold transition-all duration-300 group-focus-visible:outline-2 group-focus-visible:outline-offset-4 group-focus-visible:outline-accent sm:px-5 sm:text-base",
                  human ? "border-human text-human" : "border-rule text-ink-soft",
                  on && !human && "border-agent bg-agent text-ground shadow-[0_0_44px_rgb(255_203_135/0.45)]",
                  on && human && "bg-human text-ground shadow-[0_0_44px_rgb(255_140_155/0.5)]",
                )}
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>
      <div className="mt-10 flex min-h-32 flex-col items-center text-center">
        <p className="max-w-[32ch] text-balance text-2xl font-bold leading-tight tracking-[-0.02em] sm:text-3xl">{what}</p>
        <p className="mt-3 text-ink-soft">
          {gate ? <strong className="text-human">{name}: a decisão é sua</strong> : <>Entrega: {out}</>}
        </p>
      </div>
    </div>
  );
}
