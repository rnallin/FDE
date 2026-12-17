"use client";

import { useMemo, useState } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

type DbNode = {
  id: string;
  kind: string;
  key: string;
  label: string;
  props: unknown;
};
type DbEdge = {
  id: string;
  fromId: string;
  toId: string;
  kind: string;
};

const KIND_COLOR: Record<string, string> = {
  system: "#0ea5e9",
  process: "#171717",
  step: "#64748b",
  role: "#a855f7",
  data_asset: "#f59e0b",
  permission: "#ef4444",
  opportunity: "#10b981",
  agent: "#059669",
};

export function GraphView({
  nodes,
  edges,
}: {
  nodes: DbNode[];
  edges: DbEdge[];
}) {
  const processes = nodes.filter((n) => n.kind === "process");
  const [procFilter, setProcFilter] = useState<string>("all");

  const { rfNodes, rfEdges } = useMemo(() => {
    const filtered =
      procFilter === "all"
        ? nodes
        : nodes.filter(
            (n) =>
              n.kind !== "step" || n.key.startsWith(`${procFilter}:`),
          );
    const ids = new Set(filtered.map((n) => n.id));

    // Deterministic layered layout: processes in a top row, their steps
    // left-to-right below, systems/roles/data at the bottom.
    const pos = new Map<string, { x: number; y: number }>();
    const procs = filtered.filter((n) => n.kind === "process");
    procs.forEach((p, i) => pos.set(p.id, { x: i * 400, y: 0 }));
    const stepsByProc = new Map<string, DbNode[]>();
    for (const n of filtered.filter((x) => x.kind === "step")) {
      const proc = n.key.split(":")[0];
      stepsByProc.set(proc, [...(stepsByProc.get(proc) ?? []), n]);
    }
    for (const p of procs) {
      const steps = (stepsByProc.get(p.key) ?? []).sort((a, b) =>
        a.key.localeCompare(b.key),
      );
      const base = pos.get(p.id)!;
      steps.forEach((s, i) =>
        pos.set(s.id, { x: base.x + i * 170, y: 120 + (i % 2) * 60 }),
      );
    }
    const rest = filtered.filter(
      (n) => !pos.has(n.id) && n.kind !== "step" && n.kind !== "process",
    );
    rest.forEach((n, i) =>
      pos.set(n.id, { x: (i % 8) * 200, y: 340 + Math.floor(i / 8) * 90 }),
    );

    const rfNodes: Node[] = filtered.map((n) => ({
      id: n.id,
      position: pos.get(n.id) ?? { x: 0, y: 0 },
      data: { label: `${n.label}` },
      style: {
        border: `2px solid ${KIND_COLOR[n.kind] ?? "#999"}`,
        borderRadius: 8,
        fontSize: 11,
        padding: 6,
        width: 150,
        background: "#fff",
      },
    }));
    const rfEdges: Edge[] = edges
      .filter((e) => ids.has(e.fromId) && ids.has(e.toId))
      .map((e) => ({
        id: e.id,
        source: e.fromId,
        target: e.toId,
        label: e.kind === "loops_back_to" ? "loop" : undefined,
        animated: e.kind === "loops_back_to",
        style:
          e.kind === "loops_back_to"
            ? { stroke: "#ef4444", strokeWidth: 2 }
            : { stroke: "#cbd5e1" },
      }));
    return { rfNodes, rfEdges };
  }, [nodes, edges, procFilter]);

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center gap-3">
        <select
          className="rounded-md border px-2 py-1 text-sm"
          value={procFilter}
          onChange={(e) => setProcFilter(e.target.value)}
        >
          <option value="all">Todos os processos</option>
          {processes.map((p) => (
            <option key={p.id} value={p.key}>
              {p.label}
            </option>
          ))}
        </select>
        <div className="flex gap-2 text-xs text-neutral-500">
          {Object.entries(KIND_COLOR).map(([k, c]) => (
            <span key={k} className="flex items-center gap-1">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: c }}
              />
              {k}
            </span>
          ))}
        </div>
      </div>
      <div className="flex-1 rounded-xl border bg-white">
        <ReactFlow nodes={rfNodes} edges={rfEdges} fitView proOptions={{ hideAttribution: true }}>
          <Background />
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
}
