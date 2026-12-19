import { describe, expect, it } from "vitest";
import { loadOperation } from "@/lib/content/operation";
import { MAX_QUEUE, OperationSim, RING, type Mode } from "@/lib/site/operation";

const op = loadOperation();
const steps = op.processes.flatMap((p) => p.steps);

function run(mode: Mode, seconds: number, sim = new OperationSim(op.processes)) {
  sim.setMode(mode);
  for (let t = 0; t < seconds; t += 0.05) sim.tick(0.05);
  return sim;
}

describe("example operation", () => {
  it("draws every step and system of the demo audit once, in Portuguese", () => {
    expect(op.processes.map((p) => p.steps.length)).toEqual([8, 5, 5, 20]);
    expect(op.systems).toHaveLength(11);
    expect(new Set(steps.map((s) => `${s.x},${s.y}`)).size).toBe(steps.length);
    for (const s of steps) {
      expect(Math.hypot(s.x - RING.c, s.y - RING.c)).toBeCloseTo(RING.step, 0);
      expect(s.name).not.toMatch(/\b(quote|customer|order|check|approval)\b/i);
    }
  });

  it("keeps the systems far enough apart to read their names", () => {
    const a = op.systems.map((s) => s.a).sort((x, y) => x - y);
    const gaps = a.map((v, i) => (a[i + 1] ?? a[0] + 360) - v);
    expect(Math.min(...gaps)).toBeGreaterThan(25);
  });

  it("grows the queue at the longest step of each process", () => {
    const sim = run("today", 60);
    const ap = sim.stations[0].map((s) => s.queue.length);
    expect(ap.indexOf(Math.max(...ap))).toBe(1); // "Conferir pedido de compra", 6 min
    expect(Math.max(...ap)).toBeGreaterThan(3);
  });

  it("drains the queue when the destinations apply, and stays bounded in both modes", () => {
    const today = run("today", 60);
    const before = today.waiting;
    expect(before).toBeGreaterThan(20);
    for (const s of today.stations.flat()) expect(s.queue.length).toBeLessThanOrEqual(MAX_QUEUE * 3);
    expect(run("forward", 60, today).waiting).toBeLessThan(before / 3);
  });

  it("skips the steps that should not exist", () => {
    const sim = run("forward", 40);
    const deleted = op.processes.flatMap((p, i) =>
      p.steps.flatMap((s, k) => (s.bucket === "delete" ? [`${i}:${k}`] : [])),
    );
    expect(deleted.length).toBeGreaterThan(0);
    for (const s of sim.started) expect(deleted).not.toContain(`${s.process}:${s.step}`);
  });

  it("shows a burst as a longer queue", () => {
    const sim = run("forward", 20);
    const before = sim.items.size;
    sim.burst();
    expect(sim.items.size).toBe(before + 24);
  });
});
