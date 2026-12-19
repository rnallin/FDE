import { cn } from "@/lib/utils";

export interface FanRow {
  name: string;
  note: string;
  /** Planned, optional or otherwise not always there: drawn as a broken line. */
  dashed?: boolean;
}

/**
 * Forward at the center and a line to each neighbour, with data moving along
 * it. `inward` says which way the data goes. Text is HTML, so it stays legible.
 */
export function Fan({ rows, inward, hub }: { rows: FanRow[]; inward: boolean; hub: string }) {
  const n = rows.length;
  const line = (i: number) => {
    const y = ((i + 0.5) / n) * 100;
    return inward ? `M0,${y}C55,${y} 45,50 100,50` : `M0,50C55,50 45,${y} 100,${y}`;
  };
  const lines = (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className="h-full w-full">
      {rows.map((r, i) => (
        <g key={r.name} fill="none">
          <path d={line(i)} stroke="var(--color-ink-mute)" strokeWidth="1.5" strokeDasharray={r.dashed ? "4 6" : undefined} opacity={r.dashed ? 0.7 : 0.5} vectorEffect="non-scaling-stroke" />
          {!r.dashed && (
            <path d={line(i)} stroke="var(--color-agent)" strokeWidth="3" vectorEffect="non-scaling-stroke" className="flow" style={{ animationDelay: `${-i * 0.37}s` }} />
          )}
        </g>
      ))}
    </svg>
  );
  const core = (
    <div className="flex items-center justify-center">
      <div className="grid aspect-square w-24 place-items-center rounded-full border border-agent/60 bg-[radial-gradient(closest-side,#5b3a17,var(--color-ground))] text-center text-sm font-bold shadow-[0_0_70px_rgb(255_203_135/0.22)] sm:w-40 sm:text-xl">
        {hub}
      </div>
    </div>
  );
  return (
    <div className={cn("grid", inward ? "grid-cols-[1fr_3rem_auto] sm:grid-cols-[1fr_minmax(6rem,18rem)_auto]" : "grid-cols-[auto_3rem_1fr] sm:grid-cols-[auto_minmax(6rem,18rem)_1fr]")}>
      {!inward && core}
      {!inward && lines}
      <ul className="grid" style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))` }}>
        {rows.map((r) => (
          <li key={r.name} className="flex flex-col justify-center py-2.5">
            <div className={cn("rounded-xl border px-4 py-3", r.dashed ? "border-dashed border-ink-mute/60" : "border-rule bg-panel")}>
              <p className="font-semibold leading-snug">{r.name}</p>
              <p className="text-sm leading-snug text-ink-soft">{r.note}</p>
            </div>
          </li>
        ))}
      </ul>
      {inward && lines}
      {inward && core}
    </div>
  );
}
