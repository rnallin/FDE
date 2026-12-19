"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { CodeBlock } from "../ui";
import { Segmented } from "../segmented";

const MODES = [
  ["local", "Local"],
  ["connected", "Conectado"],
] as const;

const TEXT = {
  local: "Sem conta no Forward. O Claude lê só os arquivos que você indicar.",
  connected: "Lê o relatório da empresa, compara com o mercado e inicia auditorias pela conexão MCP.",
};

/** Which machines the files touch in each mode. */
export function ModePath({ local, connected }: { local: string; connected: string }) {
  const [mode, setMode] = useState<(typeof MODES)[number][0]>("local");
  const on = mode === "connected";
  const node = "grid min-h-20 place-items-center rounded-2xl border px-3 py-4 text-center font-semibold leading-tight transition-all duration-500";
  const wire = (live: boolean) => (
    <>
      <span
        aria-hidden
        className={cn("mx-auto h-6 w-0 border-l-2 transition-colors duration-500 sm:hidden", live ? "border-agent" : "border-dashed border-ink-mute/50")}
      />
      <svg viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden className={cn("h-3 w-full transition-opacity duration-500 max-sm:hidden", !live && "opacity-25")}>
        <path d="M0,5H100" stroke="var(--color-ink-mute)" strokeWidth="1.5" strokeDasharray={live ? undefined : "4 6"} vectorEffect="non-scaling-stroke" />
        {live && <path d="M0,5H100" stroke="var(--color-agent)" strokeWidth="3" className="flow" vectorEffect="non-scaling-stroke" />}
      </svg>
    </>
  );
  return (
    <div>
      <Segmented label="Modo do plugin" options={MODES} value={mode} onChange={setMode} />
      <div className="mt-8 grid items-center sm:grid-cols-[1.1fr_5rem_1.1fr_5rem_1fr_5rem_1fr]">
        <div className={cn(node, "border-ink-mute bg-panel")}>Seus arquivos</div>
        {wire(true)}
        <div className={cn(node, "border-agent bg-panel text-agent")}>Claude Code + plugin</div>
        {wire(true)}
        <div className={cn(node, "border-ink-mute bg-panel")}>Claude</div>
        {wire(on)}
        <div className={cn(node, on ? "border-agent bg-agent text-ground" : "border-dashed border-rule text-ink-mute")}>Forward</div>
      </div>
      <div className="mt-8 grid items-center gap-8 lg:grid-cols-[1fr_1.4fr]">
        <p aria-live="polite" className="text-balance text-xl font-semibold leading-snug">
          {TEXT[mode]}
        </p>
        {on ? (
          <CodeBlock label="Terminal, antes de abrir o Claude Code" code={connected} />
        ) : (
          <CodeBlock label="No Claude Code" code={local} />
        )}
      </div>
    </div>
  );
}
