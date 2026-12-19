/**
 * The example company as a living system: where each step sits on the ring, and
 * a small queue simulation of the work moving through it. Pure, so it can be
 * tested and can run in the browser.
 *
 * The map (steps, minutes, systems, rework loops, destinations) comes from the
 * demo audit. The pace of the simulation is illustrative: it shows how queues
 * form, and it is not a promise of result.
 */
export type Bucket = "delete" | "plain_code" | "agent" | "human";
export type Mode = "today" | "forward";

export interface RawStep {
  name: string;
  system: string;
  owner: string;
  minutes: number;
  bucket: Bucket;
  /** Indexes of the earlier steps this one sends work back to. */
  loopTo: number[];
  /** Share of items that pass here; below 1 for exception steps. */
  visits: number;
}
export interface RawProcess {
  key: string;
  name: string;
  volume: number;
  steps: RawStep[];
}

export interface Placed {
  x: number;
  y: number;
  /** Degrees, clockwise, 0 at the right. */
  a: number;
}
export type Step = RawStep & Placed;
export interface Process extends Omit<RawProcess, "steps"> {
  steps: Step[];
}
export interface Operation {
  processes: Process[];
  systems: Array<Placed & { name: string }>;
}

export const RING = { c: 500, step: 384, system: 252, core: 150, label: 494 };
const GAP = 1.8;
const LOOP_CHANCE = 0.12;
/** New work stops arriving while a step already has this many items waiting. */
export const MAX_QUEUE = 9;

const rad = (a: number) => (a * Math.PI) / 180;
const r1 = (v: number) => Math.round(v * 10) / 10;

export function at(a: number, r: number): { x: number; y: number } {
  return { x: RING.c + r * Math.cos(rad(a)), y: RING.c + r * Math.sin(rad(a)) };
}

/** Steps go around the ring, one arc per process; systems sit inside it. */
export function layout(processes: RawProcess[]): Operation {
  const slots = processes.reduce((t, p) => t + p.steps.length + GAP, 0);
  let slot = GAP / 2;
  const placed = processes.map((p) => {
    const steps = p.steps.map((s) => {
      const a = r1(-90 + (slot / slots) * 360);
      slot += 1;
      const { x, y } = at(a, RING.step);
      return { ...s, a, x: r1(x), y: r1(y) };
    });
    slot += GAP;
    return { ...p, steps };
  });

  // A system goes next to the steps that use it, then neighbours push apart.
  const uses = new Map<string, number[]>();
  for (const s of placed.flatMap((p) => p.steps)) {
    uses.set(s.system, [...(uses.get(s.system) ?? []), s.a]);
  }
  const systems = [...uses].map(([name, angles]) => {
    const x = angles.reduce((t, a) => t + Math.cos(rad(a)), 0);
    const y = angles.reduce((t, a) => t + Math.sin(rad(a)), 0);
    return { name, a: (Math.atan2(y, x) * 180) / Math.PI };
  });
  const min = (360 / systems.length) * 0.94;
  for (let round = 0; round < 200; round++) {
    systems.sort((p, q) => p.a - q.a);
    systems.forEach((s, i) => {
      const next = systems[(i + 1) % systems.length];
      const gap = next.a - s.a + (i === systems.length - 1 ? 360 : 0);
      if (gap < min) {
        s.a -= (min - gap) / 2;
        next.a += (min - gap) / 2;
      }
    });
  }
  return {
    processes: placed,
    systems: systems.map((s) => {
      const { x, y } = at(s.a, RING.system);
      return { name: s.name, a: r1(s.a), x: r1(x), y: r1(y) };
    }),
  };
}

/** Rework travels outside the ring; the longer the way back, the wider the arc. */
export function loopPoint(from: number, to: number, t: number): { x: number; y: number } {
  const lift = Math.min(88, 30 + Math.abs(from - to) * 0.7);
  return at(from + (to - from) * t, RING.step + lift * Math.sin(Math.PI * t));
}

interface Item {
  process: number;
  step: number;
  state: "move" | "wait" | "work";
  t: number;
  duration: number;
  from: number;
  loop: boolean;
}

interface Station {
  queue: Item[];
  busy: Item | null;
}

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Each step is a counter that serves one item at a time. Today, the step that
 * takes longest works at the limit of the demand, so that is where the queue
 * grows. With Forward, steps marked "eliminar" are skipped, code and agent
 * steps answer at once, and people share only the human steps. The chance of
 * rework is the same in both modes.
 */
export class OperationSim {
  mode: Mode = "today";
  readonly items = new Set<Item>();
  readonly stations: Station[][];
  /** Steps that started working since the last read. */
  started: Array<{ process: number; step: number }> = [];
  private readonly rand: () => number;
  private readonly interval: number[];
  private readonly next: number[];
  private readonly load: number[][];
  private readonly freed: number[];

  constructor(
    private readonly processes: Array<Pick<RawProcess, "volume"> & { steps: RawStep[] }>,
    seed = 7,
  ) {
    this.rand = random(seed);
    const top = Math.max(...processes.map((p) => p.volume));
    this.interval = processes.map((p) => 0.7 * Math.sqrt(top / p.volume));
    this.next = this.interval.map((i) => i * this.rand());
    this.load = processes.map((p) => {
      const work = p.steps.map((s) => Math.log1p(s.minutes * s.visits));
      const max = Math.max(...work);
      return work.map((w) => (w === 0 ? 0.05 : 0.2 + 0.92 * (w / max)));
    });
    this.freed = processes.map((p, i) => {
      const all = this.load[i].reduce((t, l) => t + l, 0);
      const human = this.load[i].reduce((t, l, k) => t + (p.steps[k].bucket === "human" ? l : 0), 0);
      return Math.max(0.3, human / all);
    });
    this.stations = processes.map((p) => p.steps.map(() => ({ queue: [], busy: null })));
  }

  /** Items waiting for someone to pick them up. */
  get waiting(): number {
    return this.stations.reduce((t, p) => t + p.reduce((n, s) => n + s.queue.length, 0), 0);
  }

  setMode(mode: Mode) {
    this.mode = mode;
  }

  /** A sudden rise in volume, the same in every process. */
  burst(each = 6) {
    this.processes.forEach((_, p) => {
      for (let i = 0; i < each; i++) this.enter(p, i * 0.12);
    });
  }

  tick(dt: number) {
    this.processes.forEach((_, p) => {
      this.next[p] -= dt;
      if (this.next[p] > 0) return;
      this.next[p] = this.interval[p] * (0.5 + this.rand());
      if (this.stations[p].every((s) => s.queue.length < MAX_QUEUE)) this.enter(p, 0);
    });
    for (const item of [...this.items]) {
      if (item.state === "wait") continue;
      item.t += dt;
      if (item.t < item.duration) continue;
      if (item.state === "move") this.arrive(item);
      else this.finish(item);
    }
    this.stations.forEach((steps, p) =>
      steps.forEach((st, s) => {
        if (st.busy || !st.queue.length) return;
        const item = st.queue.shift()!;
        st.busy = item;
        Object.assign(item, { state: "work", t: 0, duration: this.service(p, s) });
        this.started.push({ process: p, step: s });
      }),
    );
  }

  private enter(p: number, delay: number) {
    this.items.add({ process: p, step: 0, from: 0, state: "move", t: -delay, duration: 0.2, loop: false });
  }

  private arrive(item: Item) {
    if (this.skips(item)) return this.forward(item);
    item.state = "wait";
    this.stations[item.process][item.step].queue.push(item);
  }

  private skips({ process, step }: Item): boolean {
    const s = this.processes[process].steps[step];
    return (this.mode === "forward" && s.bucket === "delete") || this.rand() >= s.visits;
  }

  private finish(item: Item) {
    this.stations[item.process][item.step].busy = null;
    const back = this.processes[item.process].steps[item.step].loopTo.find(() => this.rand() < LOOP_CHANCE);
    if (back === undefined) return this.forward(item);
    Object.assign(item, { from: item.step, step: back, state: "move", t: 0, duration: 1.3, loop: true });
  }

  private forward(item: Item) {
    if (item.step + 1 >= this.processes[item.process].steps.length) {
      this.items.delete(item);
      return;
    }
    Object.assign(item, {
      from: item.step,
      step: item.step + 1,
      state: "move",
      t: 0,
      duration: 0.45,
      loop: false,
    });
  }

  private service(p: number, s: number): number {
    const step = this.processes[p].steps[s];
    const today = (this.load[p][s] * this.interval[p]) / step.visits;
    if (this.mode === "today") return today;
    if (step.bucket === "human") return today * this.freed[p];
    return step.bucket === "agent" ? 0.16 : 0.06;
  }
}
