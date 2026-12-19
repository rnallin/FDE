"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { useFrame, useReducedMotion } from "../use-frame";

const COMMAND = "/forward:audit ./contas-a-pagar";
const LINES: Array<[string, string?]> = [
  ["8 etapas, 1 volta de retrabalho"],
  ["■ código     15 min", "text-plain"],
  ["× eliminar    5 min", "text-ink-mute"],
  ["○ humano      3 min", "text-human"],
  ["Relatório pronto: state-of-work.md", "text-agent"],
];
const TYPE = 26;

/** The plugin at work, typed out. The figures are the synthetic example's. */
export function Terminal() {
  const still = useReducedMotion();
  const [t, setT] = useState(0);
  const done = t > COMMAND.length / TYPE + LINES.length * 0.55 + 0.6;
  const box = useFrame<HTMLDivElement>((dt) => setT((v) => v + dt), still || done);
  const typed = still ? COMMAND.length : Math.floor(t * TYPE);
  const shown = still ? LINES.length : Math.floor((t - COMMAND.length / TYPE - 0.3) / 0.55);
  return (
    <figure ref={box} className="rounded-2xl border border-rule bg-code p-6 sm:p-8">
      <pre className="min-h-56 overflow-x-auto font-mono text-[0.8125rem] leading-8 sm:text-[0.9375rem]" tabIndex={0} aria-label="Exemplo do plugin no Claude Code">
        <code>
          <span className="text-heat">&gt; </span>
          {COMMAND.slice(0, typed)}
          {!done && !still && <span aria-hidden className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-accent" />}
          {"\n"}
          {LINES.map(([l, c], i) => (
            <span key={l} className={cn("transition-opacity duration-500", c, i > shown && "opacity-0")}>
              {l}
              {"\n"}
            </span>
          ))}
        </code>
      </pre>
      <figcaption className="mt-4 text-sm text-ink-mute">Exemplo ilustrativo, com dados sintéticos.</figcaption>
    </figure>
  );
}
