import { buildGraph } from "../graphBuilder";
import type { GraphNode } from "../types";

export const map: GraphNode = {
  id: "map",
  requires: "runs:create",
  async run(state, ctx) {
    if (!state.snapshot) return { fail: "no snapshot", state };
    const stats = await buildGraph(
      ctx.db,
      ctx.actor,
      state.runId ?? "",
      state.snapshot,
    );
    const count = Object.keys(stats).length;
    const loops = Object.values(stats).reduce((s, p) => s + p.loopEdges, 0);
    const summary = `${count} processos mapeados no Operating Graph (${loops} loops de retrabalho).`;
    return {
      next: "prioritize",
      state: {
        ...state,
        graphStats: stats,
        stepSummaries: { ...state.stepSummaries, map: summary },
        log: [...state.log, `map: ${summary}`],
      },
    };
  },
};
