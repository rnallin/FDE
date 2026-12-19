"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { at, loopPoint, OperationSim, RING, type Bucket, type Mode, type Operation, type Step } from "@/lib/site/operation";
import { cn } from "@/lib/utils";
import { BUCKETS, BucketTag } from "../ui";
import { Segmented } from "../segmented";
import { useFrame, useReducedMotion } from "../use-frame";

const VIEW = 1056;
const PAD = (VIEW - 1000) / 2;
const COLOR = { agent: "#ffcb87", plain: "#b79f9a", human: "#ff8c9b", heat: "#ff4b2b", item: "#f0bd98" };
const BUCKET_COLOR: Record<Bucket, string> = {
  agent: COLOR.agent,
  plain_code: COLOR.plain,
  human: COLOR.human,
  delete: "#7a5f59",
};
const MODES = [
  ["today", "Hoje"],
  ["forward", "Com o Forward"],
] as const;
/** Seconds of "Hoje" before the picture shows the other mode by itself, once. */
const REVEAL_AFTER = 7;

type Sprites = Record<keyof typeof COLOR, HTMLCanvasElement>;

function glow(color: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 48;
  const g = c.getContext("2d")!;
  const f = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  f.addColorStop(0, color);
  f.addColorStop(0.22, color);
  f.addColorStop(0.3, `${color}66`);
  f.addColorStop(1, `${color}00`);
  g.fillStyle = f;
  g.fillRect(0, 0, 48, 48);
  return c;
}

function arc(from: number, to: number, r: number): string {
  const a = at(from, r);
  const b = at(to, r);
  const large = Math.abs(to - from) > 180 ? 1 : 0;
  return `M${a.x.toFixed(1)},${a.y.toFixed(1)}A${r},${r} 0 ${large} ${to > from ? 1 : 0} ${b.x.toFixed(1)},${b.y.toFixed(1)}`;
}

function loopPath(from: number, to: number): string {
  return Array.from({ length: 25 }, (_, i) => {
    const p = loopPoint(from, to, i / 24);
    return `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  }).join("");
}

function Node({ s, mode, on }: { s: Step; mode: Mode; on: boolean }) {
  const r = 6 + Math.min(9, Math.sqrt(s.minutes) * 0.75);
  const color = mode === "today" ? COLOR.item : BUCKET_COLOR[s.bucket];
  const common = { fill: "#12080a", stroke: color, strokeWidth: on ? 5 : 3 };
  const shape = mode === "today" ? "human" : s.bucket;
  return (
    <g transform={`translate(${s.x} ${s.y})`} opacity={shape === "delete" ? 0.55 : 1}>
      {on && <circle r={r + 13} fill={color} opacity="0.22" />}
      {shape === "human" && <circle r={r} {...common} />}
      {shape === "agent" && <circle r={r} {...common} fill={color} />}
      {shape === "plain_code" && <rect x={-r} y={-r} width={2 * r} height={2 * r} rx="2" {...common} />}
      {shape === "delete" && <path d="M-8,-8L8,8M8,-8L-8,8" stroke={color} strokeWidth="4" strokeLinecap="round" />}
    </g>
  );
}

/**
 * The example company at work. The drawing is server-rendered SVG; the items
 * move on a canvas above it, driven by `OperationSim`.
 */
export function LivingOperation({ op, className }: { op: Operation; className?: string }) {
  const id = useId();
  const still = useReducedMotion();
  const [mode, setMode] = useState<Mode>("today");
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [waiting, setWaiting] = useState(0);
  const touched = useRef(false);
  const age = useRef(0);
  const sim = useRef<OperationSim>(null);
  const sprites = useRef<Sprites>(null);
  const beams = useRef<Array<{ s: Step; life: number }>>([]);
  const canvas = useRef<HTMLCanvasElement>(null);

  const steps = useMemo(() => op.processes.flatMap((p) => p.steps.map((s) => ({ s, process: p.name }))), [op]);
  const systemOf = useMemo(() => new Map(op.systems.map((s) => [s.name, s])), [op]);
  const chord = useCallback(
    (s: Step) => {
      const to = systemOf.get(s.system)!;
      const bend = at(s.a, RING.system + 62);
      return { to, bend, d: `M${s.x},${s.y}Q${bend.x.toFixed(1)},${bend.y.toFixed(1)} ${to.x},${to.y}` };
    },
    [systemOf],
  );

  const draw = useCallback(
    (dt: number) => {
      const el = canvas.current;
      const ctx = el?.getContext("2d");
      const m = sim.current;
      if (!el || !ctx || !m) return;
      const size = el.clientWidth * Math.min(2, window.devicePixelRatio || 1);
      if (el.width !== Math.round(size)) el.width = el.height = Math.round(size);
      const k = el.width / VIEW;
      ctx.setTransform(k, 0, 0, k, PAD * k, PAD * k);
      ctx.clearRect(-PAD, -PAD, VIEW, VIEW);
      ctx.globalCompositeOperation = "screen";
      const img = (sprites.current ??= Object.fromEntries(
        Object.entries(COLOR).map(([n, c]) => [n, glow(c)]),
      ) as Sprites);
      const dot = (p: { x: number; y: number }, c: keyof typeof COLOR, r: number, alpha = 1) => {
        ctx.globalAlpha = alpha;
        ctx.drawImage(img[c], p.x - r, p.y - r, 2 * r, 2 * r);
      };

      // Forward reaches into the step that has just started, through its system.
      for (const { process, step } of m.started.splice(0)) {
        const s = op.processes[process].steps[step];
        if (m.mode === "forward" && s.bucket !== "human") beams.current.push({ s, life: 1 });
      }
      beams.current = beams.current.filter((b) => (b.life -= dt * 2.2) > 0).slice(-40);
      for (const b of beams.current) {
        const { to, bend } = chord(b.s);
        const c = b.s.bucket === "agent" ? COLOR.agent : COLOR.plain;
        const core = at(to.a, RING.core);
        ctx.globalAlpha = b.life * (b.s.bucket === "agent" ? 0.9 : 0.5);
        ctx.strokeStyle = c;
        ctx.lineWidth = b.s.bucket === "agent" ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(core.x, core.y);
        ctx.lineTo(to.x, to.y);
        ctx.quadraticCurveTo(bend.x, bend.y, b.s.x, b.s.y);
        ctx.stroke();
        dot(b.s, b.s.bucket === "agent" ? "agent" : "plain", 30, b.life * 0.6);
      }

      m.stations.forEach((list, p) =>
        list.forEach((st, i) => {
          const s = op.processes[p].steps[i];
          const n = Math.min(10, st.queue.length);
          if (n) {
            // The queue as a flame: the more work waits, the farther it reaches.
            const [from, to] = [at(s.a, RING.step), at(s.a, RING.step + 26 + n * 9)];
            const heat = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
            heat.addColorStop(0, `${COLOR.heat}cc`);
            heat.addColorStop(1, `${COLOR.heat}00`);
            ctx.strokeStyle = heat;
            ctx.lineCap = "round";
            for (const [width, alpha] of [[26, 0.25], [12, 0.5]]) {
              ctx.globalAlpha = alpha;
              ctx.lineWidth = width;
              ctx.beginPath();
              ctx.moveTo(from.x, from.y);
              ctx.lineTo(to.x, to.y);
              ctx.stroke();
            }
            dot(s, "heat", 26 + n * 3, 0.5);
          }
          for (let k = 0; k < n; k++) dot(at(s.a, RING.step + 26 + k * 9), "heat", 11);
          if (st.busy) dot(s, m.mode === "today" || s.bucket === "human" ? "human" : "agent", 24);
        }),
      );
      for (const it of m.items) {
        if (it.state !== "move" || it.t < 0) continue;
        const list = op.processes[it.process].steps;
        const [a, b] = [list[it.from].a, list[it.step].a];
        const where = (t: number) => (it.loop ? loopPoint(a, b, t) : at(a + (b - a) * t, RING.step));
        const t = Math.min(1, it.t / it.duration);
        const c = it.loop ? "heat" : m.mode === "forward" ? "agent" : "item";
        for (let n = 3; n >= 0; n--) dot(where(Math.max(0, t - n * 0.07)), c, 13 - n * 2, 1 - n * 0.24);
      }
      ctx.globalAlpha = 1;
    },
    [op, chord],
  );

  const run = useCallback((seconds: number) => {
    for (let t = 0; t < seconds; t += 0.05) sim.current?.tick(0.05);
    if (sim.current) {
      sim.current.started = [];
      setWaiting(sim.current.waiting);
    }
  }, []);

  useEffect(() => {
    sim.current = new OperationSim(op.processes);
    run(40); // open on a working day, not on an empty office
    draw(0);
  }, [op, draw, run]);

  const change = useCallback(
    (next: Mode) => {
      setMode(next);
      sim.current?.setMode(next);
      if (still || paused) {
        run(30);
        draw(0);
      }
    },
    [draw, run, still, paused],
  );

  const tick = useRef(0);
  const box = useFrame<HTMLDivElement>((dt) => {
    sim.current?.tick(dt);
    draw(dt);
    if ((tick.current += dt) > 0.25) {
      tick.current = 0;
      setWaiting(sim.current?.waiting ?? 0);
    }
    if (!touched.current && (age.current += dt) > REVEAL_AFTER) {
      touched.current = true;
      change("forward");
    }
  }, paused || still);

  const pick = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VIEW - PAD;
    const y = ((e.clientY - r.top) / r.height) * VIEW - PAD;
    let best: number | null = null;
    let near = 46;
    steps.forEach(({ s }, i) => {
      const d = Math.hypot(s.x - x, s.y - y);
      if (d < near) [near, best] = [d, i];
    });
    setActive(best);
  };

  const current = active === null ? null : steps[active];
  const detail = (i: number) => {
    const { s, process } = steps[i];
    return `${process}: ${s.name}. ${s.minutes} min, ${s.system}, ${s.owner}. Destino: ${BUCKETS[s.bucket].label}.`;
  };

  return (
    <div ref={box} className={cn("relative isolate", className)}>
      {(["today", "forward"] as const).map((m) => (
        <div
          key={m}
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[44%] -z-10 aspect-square w-[165%] -translate-x-1/2 -translate-y-1/2 transition-opacity duration-1000"
          style={{
            opacity: m === mode ? 1 : 0,
            background: `radial-gradient(closest-side, ${m === "today" ? "#5c170d" : "#4f2f12"} 0%, ${m === "today" ? "#34100d" : "#2c1a10"} 38%, transparent 100%)`,
          }}
        />
      ))}
      <div
        className="relative mx-auto max-w-[max(20rem,calc(100svh-13.5rem))] touch-pan-y rounded-full has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-accent"
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === "mouse" && setActive(null)}
      >
        <input
          type="range"
          className="sr-only"
          min={0}
          max={steps.length - 1}
          value={active ?? 0}
          aria-label="Percorrer as etapas da empresa de exemplo"
          aria-valuetext={detail(active ?? 0)}
          onChange={(e) => setActive(Number(e.target.value))}
          onFocus={() => setActive((v) => v ?? 0)}
          onBlur={() => setActive(null)}
        />
        <svg viewBox={`${-PAD} ${-PAD} ${VIEW} ${VIEW}`} className="block w-full" role="img" aria-labelledby={id}>
          <title id={id}>
            {`Mapa vivo de uma empresa de exemplo: ${op.processes.length} processos, ${steps.length} etapas e ${op.systems.length} sistemas. Os itens em vermelho esperam numa fila.`}
          </title>
          <defs>
            <radialGradient id={`${id}core`}>
              <stop offset="0" stopColor={mode === "today" ? "#5a1710" : "#5b3a17"} />
              <stop offset="1" stopColor="#12080a" />
            </radialGradient>
            {op.processes.map((p) => {
              const from = p.steps[0].a;
              const to = p.steps[p.steps.length - 1].a;
              const mid = (from + to) / 2;
              const bottom = Math.sin((mid * Math.PI) / 180) > 0.25;
              const half = Math.max(34, (to - from) / 2);
              return (
                <path
                  key={p.key}
                  id={`${id}${p.key}`}
                  d={bottom ? arc(mid + half, mid - half, RING.label + 18) : arc(mid - half, mid + half, RING.label)}
                />
              );
            })}
            {op.systems.map((s, i) => {
              const bottom = Math.sin((s.a * Math.PI) / 180) > 0.1;
              return (
                <path
                  key={s.name}
                  id={`${id}s${i}`}
                  d={bottom ? arc(s.a + 24, s.a - 24, 225) : arc(s.a - 24, s.a + 24, 209)}
                />
              );
            })}
          </defs>

          <circle cx="500" cy="500" r={RING.system} fill="none" stroke="#3b2228" strokeWidth="1.5" />
          <g className="turn" fill="none">
            <circle cx="500" cy="500" r="322" stroke="#6b4039" strokeWidth="9" strokeDasharray="1.5 9.74" opacity="0.7" />
          </g>
          <g className="turn turn-fast" fill="none" strokeLinecap="round">
            <circle cx="500" cy="500" r="172" stroke={mode === "today" ? COLOR.heat : COLOR.agent} strokeWidth="3" pathLength="360" strokeDasharray="52 308" />
            <circle cx="500" cy="500" r="172" stroke={mode === "today" ? COLOR.heat : COLOR.agent} strokeWidth="3" pathLength="360" strokeDasharray="14 346" strokeDashoffset="-180" opacity="0.6" />
          </g>
          {steps.map(({ s }, i) => (
            <path
              key={i}
              d={chord(s).d}
              fill="none"
              stroke={i === active ? "#f6e3d3" : "#4a2b31"}
              strokeWidth={i === active ? 3.5 : 1.5}
              opacity={mode === "forward" && s.bucket === "delete" ? 0.2 : 1}
            />
          ))}
          {op.processes.map((p) => (
            <g key={p.key}>
              <path d={arc(p.steps[0].a, p.steps[p.steps.length - 1].a, RING.step)} fill="none" stroke="#7b5551" strokeWidth="2.5" />
              {p.steps.flatMap((s) =>
                s.loopTo.map((t) => (
                  <path
                    key={`${s.a}-${t}`}
                    d={loopPath(s.a, p.steps[t].a)}
                    fill="none"
                    stroke={COLOR.heat}
                    strokeWidth="2"
                    strokeDasharray="3 7"
                    opacity="0.8"
                  />
                )),
              )}
              <text className="fill-ink-soft text-[40px] font-semibold sm:text-[27px]" textAnchor="middle">
                <textPath href={`#${id}${p.key}`} startOffset="50%">
                  {p.name}
                </textPath>
              </text>
            </g>
          ))}
          {op.systems.map((s, i) => (
            <g key={s.name}>
              <circle
                cx={s.x}
                cy={s.y}
                r="7"
                fill={current?.s.system === s.name ? "#f6e3d3" : "#a0847b"}
              />
              <text className="fill-ink-mute text-[20px] max-sm:hidden" textAnchor="middle">
                <textPath href={`#${id}s${i}`} startOffset="50%">
                  {s.name}
                </textPath>
              </text>
            </g>
          ))}
          <circle
            cx="500"
            cy="500"
            r={RING.core}
            fill={`url(#${id}core)`}
            stroke={mode === "today" ? COLOR.heat : COLOR.agent}
            strokeOpacity="0.6"
            strokeWidth="2"
          />
          {steps.map(({ s }, i) => (
            <Node key={i} s={s} mode={mode} on={i === active} />
          ))}
          <text x="500" y="520" textAnchor="middle" className="fill-ink text-[120px] font-bold tabular-nums tracking-[-0.04em]">
            {waiting}
          </text>
          <text x="500" y="566" textAnchor="middle" className="fill-ink-soft text-[34px] sm:text-[25px]">
            na fila
          </text>
        </svg>
        <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
        <Segmented
          label="Como a empresa trabalha"
          options={MODES}
          value={mode}
          onChange={(m) => {
            touched.current = true;
            change(m);
          }}
        />
        <button
          type="button"
          onClick={() => {
            touched.current = true;
            sim.current?.burst();
            if (still || paused) {
              run(2);
              draw(0);
            }
          }}
          className="min-h-12 rounded-full border border-rule px-5 text-[0.9375rem] font-semibold hover:border-ink-mute focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Simular um pico
        </button>
        {!still && (
          <button
            type="button"
            aria-label={paused ? "Retomar a animação" : "Pausar a animação"}
            onClick={() => setPaused(!paused)}
            className="grid h-12 w-12 place-items-center rounded-full border border-rule hover:border-ink-mute focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {paused ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
          </button>
        )}
      </div>
      <p
        className={cn(
          "mx-auto mt-4 flex min-h-12 max-w-[34rem] flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-sm",
          !current && "text-ink-mute",
        )}
      >
        {current ? (
          <>
            <strong>{current.s.name}</strong>
            <span className="text-ink-soft">
              {current.s.minutes} min, {current.s.system}
            </span>
            <BucketTag bucket={current.s.bucket} />
          </>
        ) : (
          "Simulação ilustrativa, com o mapa de uma empresa fictícia. Passe por uma etapa para ver o que ela faz."
        )}
      </p>
    </div>
  );
}
