"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { BUCKETS, BucketTag, type Bucket } from "../ui";

/** The order matters: the cheapest answer comes first. */
const QUESTIONS: Array<{ q: string; exit: Bucket; answer: string; pass: string }> = [
  { q: "Esta etapa deveria existir?", exit: "delete", answer: "não", pass: "sim" },
  { q: "A regra é fixa?", exit: "plain_code", answer: "sim", pass: "não" },
  { q: "Dá para delegar a decisão?", exit: "agent", answer: "sim", pass: "não" },
];
const EXAMPLES: Array<[string, Bucket]> = [
  ["Ler e classificar chamado", "agent"],
  ["Imprimir e colher visto", "delete"],
  ["Checar duplicidade", "plain_code"],
  ["Aprovar pagamento", "human"],
];
const GLOW: Record<Bucket, string> = {
  delete: "border-ink-mute",
  plain_code: "border-plain shadow-[0_0_40px_rgb(183_180_184/0.35)]",
  agent: "border-agent shadow-[0_0_44px_rgb(255_203_135/0.45)]",
  human: "border-human shadow-[0_0_44px_rgb(255_140_155/0.45)]",
};

function Exit({ bucket, on, delay }: { bucket: Bucket; on: boolean; delay: number }) {
  return (
    <div
      style={{ transitionDelay: on ? `${delay}ms` : "0ms" }}
      className={cn(
        "rounded-2xl border bg-ground px-5 py-4 transition-all duration-500",
        on ? GLOW[bucket] : "border-rule opacity-45",
      )}
    >
      <BucketTag bucket={bucket} className="text-lg font-bold" />
      <p className="mt-0.5 text-sm text-ink-soft">{BUCKETS[bucket].when}</p>
    </div>
  );
}

/** Pick a step and watch which question takes it out of the line. */
export function Destiny() {
  const [pick, setPick] = useState(0);
  const bucket = EXAMPLES[pick][1];
  const found = QUESTIONS.findIndex((q) => q.exit === bucket);
  const depth = found === -1 ? QUESTIONS.length : found;
  return (
    <div>
      <div role="group" aria-label="Escolha uma etapa" className="flex flex-wrap gap-2.5">
        {EXAMPLES.map(([name], i) => (
          <button
            key={name}
            type="button"
            aria-pressed={i === pick}
            onClick={() => setPick(i)}
            className="min-h-11 rounded-full border border-rule px-5 text-[0.9375rem] font-semibold text-ink-soft transition-colors hover:border-ink-mute hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-ground"
          >
            {name}
          </button>
        ))}
      </div>
      <div key={pick} className="mt-10">
        {QUESTIONS.map((q, i) => {
          const reached = i <= depth;
          const exits = i === depth;
          return (
            <div key={q.q} className="grid items-center gap-x-0 md:grid-cols-[1fr_9rem_1fr]">
              <div className="relative pb-4 md:pb-10">
                <p
                  className={cn(
                    "relative z-10 rounded-2xl border bg-panel px-6 py-5 text-xl font-bold leading-tight tracking-[-0.015em]",
                    reached ? "border-ink-mute text-ink" : "border-rule text-ink-mute",
                  )}
                >
                  {q.q}
                </p>
                <span
                  aria-hidden
                  className={cn("absolute bottom-0 left-10 h-4 w-0.5 md:h-10", i < depth ? "bg-heat" : "bg-rule")}
                />
                <span className="absolute bottom-2 left-14 hidden text-sm text-ink-mute md:block">{q.pass}</span>
              </div>
              <div className="relative hidden h-full pb-10 md:block">
                <span
                  aria-hidden
                  className={cn("absolute inset-x-0 top-[calc(50%-1.25rem)] h-0.5", exits ? "bg-gradient-to-r from-heat to-agent" : "bg-rule")}
                />
                <span className="absolute inset-x-0 top-[calc(50%-3.1rem)] text-center text-sm text-ink-mute">{q.answer}</span>
              </div>
              <div className="pb-4 pl-10 md:pb-10 md:pl-0">
                <Exit bucket={q.exit} on={exits} delay={i * 260} />
              </div>
            </div>
          );
        })}
        <div className="md:w-[calc((100%-9rem)/2)]">
          <Exit bucket="human" on={depth === QUESTIONS.length} delay={780} />
        </div>
      </div>
    </div>
  );
}
