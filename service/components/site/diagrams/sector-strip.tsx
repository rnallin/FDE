"use client";

import { useId, useState } from "react";
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface SectorRow {
  sector: string;
  /** One median per indicator, in the order of `heads`; null when the sample is too small. */
  values: Array<number | null>;
}

/** Every sector as a dot on each indicator's scale. Pick one and find it on all of them. */
export function SectorStrip({ heads, rows }: { heads: string[]; rows: SectorRow[] }) {
  const id = useId();
  const [pick, setPick] = useState(rows[0].sector);
  return (
    <div>
      <label htmlFor={id} className="block text-ink-soft">
        Seu setor
      </label>
      <select
        id={id}
        value={pick}
        onChange={(e) => setPick(e.target.value)}
        className="mt-2 w-full max-w-md rounded-xl border border-ink/25 bg-panel px-4 py-3 text-lg font-semibold focus-visible:outline-2 focus-visible:outline-accent"
      >
        {rows.map((r) => (
          <option key={r.sector}>{r.sector}</option>
        ))}
      </select>
      <div className="mt-12 space-y-12">
        {heads.map((h, i) => {
          const known = rows.filter((r) => r.values[i] !== null).map((r) => ({ sector: r.sector, v: r.values[i]! }));
          const [lo, hi] = [Math.min(...known.map((k) => k.v)), Math.max(...known.map((k) => k.v))];
          const mine = known.find((k) => k.sector === pick);
          return (
            <div key={h}>
              <div className="flex items-baseline justify-between gap-6">
                <h3 className="font-semibold leading-snug">{h}</h3>
                <p aria-live="polite" className={cn("shrink-0 font-bold tracking-[-0.03em]", mine ? "text-4xl" : "text-lg text-ink-mute")}>
                  {mine ? num(mine.v) : "sem amostra"}
                </p>
              </div>
              <div className="relative mx-3 mt-6 h-6">
                <span aria-hidden className="absolute -inset-x-3 top-1/2 h-px bg-rule" />
                {known.map((k) => {
                  const on = k.sector === pick;
                  return (
                    <button
                      key={k.sector}
                      type="button"
                      tabIndex={-1}
                      aria-hidden
                      title={`${k.sector}: ${num(k.v)}`}
                      onClick={() => setPick(k.sector)}
                      style={{ left: `${((k.v - lo) / (hi - lo || 1)) * 100}%` }}
                      className={cn("absolute top-1/2 grid h-6 w-6 -translate-x-1/2 -translate-y-1/2 place-items-center", on && "z-10")}
                    >
                      <span
                        className={cn(
                          "block rounded-full transition-all duration-500",
                          on ? "h-5 w-5 bg-agent shadow-[0_0_30px_rgb(255_203_135/0.7)]" : "h-2.5 w-2.5 bg-ink-mute/60 hover:bg-ink-soft",
                        )}
                      />
                    </button>
                  );
                })}
              </div>
              <p className="mt-2 flex justify-between text-sm text-ink-mute">
                <span>{num(lo)}</span>
                <span>{num(hi)}</span>
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
