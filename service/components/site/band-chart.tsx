"use client";

import { useEffect, useId, useRef, useState } from "react";
import { num, int } from "@/lib/format";

interface Point {
  year: number;
  p25: number;
  p50: number;
  p75: number;
  n: number;
}

const H = 260;
const M = { top: 16, right: 108, bottom: 28, left: 40 };

/** Clean ticks from zero: 1, 2, 2.5 or 5 times a power of ten. */
function ticks(max: number): number[] {
  const raw = max / 5;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)!;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}

/** Median line with the P25–P75 band, one value per year. */
export function BandChart({
  series,
  unit,
  title,
}: {
  series: Point[];
  unit: string;
  title: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState<number | null>(null);
  const id = useId();

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const last = series.length - 1;
  const yTicks = ticks(Math.max(...series.map((p) => p.p75)));
  const yMax = yTicks[yTicks.length - 1];
  const plotW = width - M.left - M.right;
  const plotH = H - M.top - M.bottom;
  const x = (i: number) => M.left + (i / last) * plotW;
  const y = (v: number) => M.top + plotH - (v / yMax) * plotH;
  const path = (pts: Array<[number, number]>) =>
    pts.map(([px, py], i) => `${i ? "L" : "M"}${px.toFixed(1)},${py.toFixed(1)}`).join("");
  const band =
    path(series.map((p, i) => [x(i), y(p.p75)])) +
    path(series.map((p, i) => [x(i), y(p.p25)] as [number, number]).reverse()).replace("M", "L") +
    "Z";
  const suffix = unit === "%" ? "%" : ` ${unit}`;
  const fmt = (v: number) => `${num(v)}${suffix}`;
  const every = width < 480 ? 5 : 3;
  const end = series[last];
  const a = active == null ? null : series[active];

  return (
    <figure>
      <div
        ref={box}
        className="relative rounded-sm has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-4 has-[input:focus-visible]:outline-accent"
      >
        <input
          type="range"
          className="sr-only"
          min={0}
          max={last}
          value={active ?? last}
          aria-label={`Ano no gráfico: ${title}`}
          aria-valuetext={((p) =>
            `${p.year}: mediana ${fmt(p.p50)}, P25 ${fmt(p.p25)}, P75 ${fmt(p.p75)}`)(
            series[active ?? last],
          )}
          onChange={(e) => setActive(Number(e.target.value))}
          onFocus={() => setActive((v) => v ?? last)}
          onBlur={() => setActive(null)}
        />
        <svg
          width={width}
          height={H}
          className="block max-w-full"
          role="img"
          aria-labelledby={id}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const i = Math.round(((e.clientX - r.left - M.left) / plotW) * last);
            setActive(Math.min(last, Math.max(0, i)));
          }}
          onPointerLeave={() => setActive(null)}
        >
          <title id={id}>
            {`${title}, ${series[0].year} a ${end.year}. Mediana em ${end.year}: ${fmt(end.p50)}.`}
          </title>
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={M.left} x2={M.left + plotW} y1={y(t)} y2={y(t)} stroke="var(--color-rule)" strokeWidth="1" />
              <text x={M.left - 8} y={y(t) + 4} textAnchor="end" fontSize="12" fill="var(--color-ink-mute)" className="tabular-nums">
                {t.toLocaleString("pt-BR")}
              </text>
            </g>
          ))}
          {series.map((p, i) =>
            (last - i) % every === 0 ? (
              <text key={p.year} x={x(i)} y={H - 8} textAnchor="middle" fontSize="12" fill="var(--color-ink-mute)">
                {p.year}
              </text>
            ) : null,
          )}
          <path d={band} fill="var(--color-accent)" opacity="0.16" />
          {a && active != null && (
            <line x1={x(active)} x2={x(active)} y1={M.top} y2={M.top + plotH} stroke="var(--color-ink-mute)" strokeWidth="1" />
          )}
          <path
            d={path(series.map((p, i) => [x(i), y(p.p50)]))}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          <circle
            cx={x(active ?? last)}
            cy={y((a ?? end).p50)}
            r="4.5"
            fill="var(--color-accent)"
            stroke="var(--color-ground)"
            strokeWidth="2"
          />
          {(
            [
              ["P75", end.p75, false],
              ["Mediana", end.p50, true],
              ["P25", end.p25, false],
            ] as const
          ).map(([label, v, strong]) => (
            <text
              key={label}
              x={M.left + plotW + 10}
              y={y(v) + 4}
              fontSize="12"
              fontWeight={strong ? 700 : 400}
              fill={strong ? "var(--color-ink)" : "var(--color-ink-mute)"}
            >
              {label} {num(v)}
            </text>
          ))}
        </svg>
        {a && active != null && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-44 rounded-md border border-rule bg-panel p-3 text-sm"
            style={{ left: Math.min(Math.max(x(active) + (x(active) > width / 2 ? -188 : 12), 0), width - 176) }}
          >
            <p className="font-semibold">{a.year}</p>
            <ul className="mt-1.5 space-y-0.5 tabular-nums">
              {(
                [
                  [a.p75, "P75"],
                  [a.p50, "mediana"],
                  [a.p25, "P25"],
                ] as const
              ).map(([v, label]) => (
                <li key={label} className="flex items-baseline gap-2">
                  <strong className={label === "mediana" ? "font-bold" : "font-semibold"}>{fmt(v)}</strong>
                  <span className="text-ink-soft">{label}</span>
                </li>
              ))}
            </ul>
            <p className="mt-1.5 text-xs text-ink-mute">{int(a.n)} companhias</p>
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-ink-soft hover:text-ink">Ver os números em tabela</summary>
        <div className="mt-3 max-h-72 overflow-auto">
          <table className="ledger">
            <thead>
              <tr>
                <th>Ano</th>
                <th className="fig">P25</th>
                <th className="fig">Mediana</th>
                <th className="fig">P75</th>
                <th className="fig">Companhias</th>
              </tr>
            </thead>
            <tbody>
              {series.map((p) => (
                <tr key={p.year}>
                  <td>{p.year}</td>
                  <td className="fig">{num(p.p25)}</td>
                  <td className="fig">{num(p.p50)}</td>
                  <td className="fig">{num(p.p75)}</td>
                  <td className="fig">{int(p.n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
