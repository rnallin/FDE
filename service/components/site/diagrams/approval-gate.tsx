"use client";

import { useEffect, useState } from "react";
import { Bot, EyeOff, FileText, Hand, Server } from "lucide-react";
import { redact } from "@/lib/governance/pii";
import { cn } from "@/lib/utils";
import { useFrame } from "../use-frame";

// Invented supplier; the CNPJ is a well-known test number.
const RAW = "Fatura 4812, Fornecedor Exemplo, CNPJ 11.222.333/0001-81, contato@exemplo.com";
const MASKED = redact(RAW).text;
const STOPS = [
  [FileText, "Documento"],
  [EyeOff, "Máscara"],
  [Bot, "Agente"],
  [Hand, "Você"],
  [Server, "ERP"],
] as const;
/** Seconds at each stop before the gate; the gate itself waits for a person. */
const PACE = [1.3, 1.5, 1.5];
const GATE = 3;

type Choice = "approved" | "refused" | null;

/** The visitor is the approver: nothing reaches the ERP until they say so. */
export function ApprovalGate() {
  const [stop, setStop] = useState(0);
  const [choice, setChoice] = useState<Choice>(null);
  const [visible, setVisible] = useState(false);
  const box = useFrame<HTMLDivElement>(() => setVisible(true), visible);

  useEffect(() => {
    if (!visible || stop >= GATE) return;
    const t = setTimeout(() => setStop(stop + 1), PACE[stop] * 1000);
    return () => clearTimeout(t);
  }, [visible, stop]);

  const decide = (c: Choice) => {
    setChoice(c);
    setStop(c === "approved" ? 4 : 2);
  };
  const waiting = stop === GATE && !choice;
  const log = [
    "Fatura 4812 recebida",
    stop >= 1 && "2 dados pessoais mascarados",
    stop >= 2 && "Agente propôs o lançamento",
    (stop >= GATE || choice) && "Parado: falta a aprovação de uma pessoa",
    choice === "approved" && "Você aprovou. Lançado no ERP",
    choice === "refused" && "Você recusou. Nada foi escrito",
  ].filter((l): l is string => Boolean(l));

  return (
    <div ref={box}>
      <ol className="relative grid h-[26rem] grid-rows-5 sm:h-auto sm:grid-cols-5 sm:grid-rows-1">
        <li aria-hidden className="absolute bottom-[10%] left-7 top-[10%] w-px bg-rule sm:inset-x-[10%] sm:bottom-auto sm:top-8 sm:h-px sm:w-auto" />
        {/* The line past the gate stays broken until someone approves. */}
        <li
          aria-hidden
          className={cn(
            "absolute bottom-[10%] left-[calc(1.75rem-1px)] top-[10%] w-[3px] origin-top bg-gradient-to-b from-heat to-agent transition-transform duration-1000 ease-in-out sm:inset-x-[10%] sm:bottom-auto sm:top-[calc(2rem-1px)] sm:h-[3px] sm:w-auto sm:origin-left sm:bg-gradient-to-r",
            "scale-y-(--done) sm:scale-x-(--done) sm:scale-y-100",
          )}
          style={{ "--done": stop / 4 } as React.CSSProperties}
        />
        {STOPS.map(([Icon, label], i) => {
          const on = i <= stop;
          const gate = i === GATE && waiting;
          return (
            <li key={label} className="relative z-10 flex items-center gap-4 sm:flex-col sm:gap-3">
              <span
                className={cn(
                  "grid h-14 w-14 shrink-0 place-items-center rounded-full border bg-ground transition-all duration-500 sm:h-16 sm:w-16",
                  on ? "border-agent text-agent" : "border-rule text-ink-mute",
                  i === GATE && on && "border-human text-human",
                  gate && "shadow-[0_0_0_8px_rgb(255_140_155/0.16),0_0_44px_rgb(255_140_155/0.5)]",
                )}
              >
                <Icon className="h-6 w-6" aria-hidden />
              </span>
              <span className={cn("font-semibold", on ? "text-ink" : "text-ink-mute")}>{label}</span>
            </li>
          );
        })}
      </ol>

      <div className="mt-10 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="flex min-h-52 flex-col justify-between gap-6 rounded-2xl bg-panel p-6">
          <p className="break-words font-mono text-[0.9375rem] leading-relaxed">
            {stop === 0 && !choice ? RAW : MASKED}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {choice ? (
              <button
                type="button"
                onClick={() => {
                  setChoice(null);
                  setStop(0);
                }}
                className="min-h-11 rounded-full border border-ink/25 px-6 font-semibold hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
              >
                Ver de novo
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={!waiting}
                  onClick={() => decide("approved")}
                  className="min-h-11 rounded-full bg-human px-6 font-semibold text-ground transition-opacity hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-30"
                >
                  Aprovar
                </button>
                <button
                  type="button"
                  disabled={!waiting}
                  onClick={() => decide("refused")}
                  className="min-h-11 rounded-full border border-ink/25 px-6 font-semibold transition-opacity hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-30"
                >
                  Recusar
                </button>
              </>
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-rule p-6">
          <h3 className="font-semibold">Trilha de auditoria</h3>
          <ol aria-live="polite" className="mt-3 space-y-2 text-[0.9375rem]">
            {log.map((l, i) => (
              <li key={l} className={i === log.length - 1 ? "text-ink" : "text-ink-mute"}>
                {l}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-mute">Demonstração com dados fictícios.</p>
    </div>
  );
}
