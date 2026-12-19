"use client";

import { useState } from "react";
import { AP_STEPS } from "@/lib/content/product";
import { cn } from "@/lib/utils";
import { BUCKETS, BucketTag, type Bucket } from "../ui";
import { Segmented } from "../segmented";

const VIEWS = [
  ["steps", "Por etapa"],
  ["fate", "Por destino"],
] as const;
const FATES: Bucket[] = ["plain_code", "delete", "human"];
const FILL: Record<Bucket, string> = {
  plain_code: "bg-plain/85 text-ground",
  delete: "border border-dashed border-ink-mute text-ink-soft",
  human: "bg-human text-ground",
  agent: "bg-agent text-ground",
};

const path = AP_STEPS.filter((s) => !s.loop && s.minutes > 0);
const total = path.reduce((t, s) => t + s.minutes, 0);
const starts = (list: typeof path) => {
  let at = 0;
  return new Map(list.map((s) => [s.name, (at += s.minutes) - s.minutes]));
};
const inOrder = starts(path);
const byFate = starts(FATES.flatMap((b) => path.filter((s) => s.bucket === b)));
const minutes = (b: Bucket) => path.filter((s) => s.bucket === b).reduce((t, s) => t + s.minutes, 0);
const share = (m: number) => `${(m / total) * 100}%`;

/** One invoice as 23 minutes of work. Each block is as wide as the time it takes. */
export function TimeStrip() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("steps");
  const fate = view === "fate";
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-5">
        <p className="text-5xl font-bold tracking-[-0.04em] sm:text-6xl">
          {total} min<span className="ml-3 text-lg font-normal tracking-normal text-ink-soft">por fatura</span>
        </p>
        <Segmented label="Como agrupar o tempo" options={VIEWS} value={view} onChange={setView} />
      </div>

      <div className="relative mt-10 h-[30rem] sm:h-40">
        {path.map((s) => (
          <div
            key={s.name}
            title={s.name}
            style={{ "--at": share((fate ? byFate : inOrder).get(s.name)!), "--size": share(s.minutes) } as React.CSSProperties}
            className="absolute inset-x-0 top-(--at) h-(--size) p-[2px] transition-[top,left] duration-700 ease-[cubic-bezier(.7,0,.2,1)] sm:inset-x-auto sm:inset-y-0 sm:left-(--at) sm:h-auto sm:w-(--size)"
          >
            <div
              className={cn(
                "flex h-full items-center justify-between gap-2 overflow-hidden rounded-lg px-3 transition-colors duration-700 sm:flex-col sm:items-start sm:p-3",
                fate ? FILL[s.bucket] : "bg-panel text-ink",
              )}
            >
              <span className="text-[0.9375rem] font-semibold leading-tight sm:text-sm">{s.short}</span>
              <span className="text-xl font-bold tabular-nums sm:text-3xl">{s.minutes}</span>
            </div>
          </div>
        ))}
        <span
          aria-hidden
          className="travel pointer-events-none absolute left-0 top-[var(--travel)] h-1 w-full -translate-y-1/2 bg-gradient-to-r from-transparent via-heat to-transparent sm:inset-y-[-14px] sm:left-[var(--travel)] sm:top-auto sm:h-auto sm:w-1 sm:translate-y-0 sm:bg-gradient-to-b"
        />
      </div>

      <dl className="mt-8 grid gap-6 sm:grid-cols-3">
        {FATES.map((b) => (
          <div key={b} className={cn("transition-opacity duration-700", !fate && "opacity-40")}>
            <dt>
              <BucketTag bucket={b} className="text-base font-semibold" />
            </dt>
            <dd className="mt-1 text-ink-soft">
              <strong className="text-2xl tabular-nums text-ink">{minutes(b)} min</strong>
              <span className="ml-2">{BUCKETS[b].when}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
