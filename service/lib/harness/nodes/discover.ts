import { z } from "zod";
import { and, desc, eq } from "drizzle-orm";
import { briefings, orgLearnings } from "@/lib/db/schema";
import { mergeSnapshots } from "@/lib/connectors/registry";
import { AUDIT_SYSTEM } from "@/lib/agent/prompts";
import type { GraphNode } from "../types";

const discoverySchema = z.object({
  summary: z.string(),
  keySystems: z.array(z.string()),
  suspectedBottlenecks: z.array(z.string()),
});

export const discover: GraphNode = {
  id: "discover",
  requires: "runs:create",
  async run(state, ctx) {
    const snaps = await Promise.all(ctx.connectors.map((c) => c.snapshot()));
    const snapshot = mergeSnapshots(snaps);
    const [briefing] = await ctx.db
      .select()
      .from(briefings)
      .where(
        and(eq(briefings.id, state.briefingId), eq(briefings.orgId, ctx.actor.orgId)),
      )
      .limit(1);

    const learningRows = await ctx.db
      .select({ content: orgLearnings.content })
      .from(orgLearnings)
      .where(eq(orgLearnings.orgId, ctx.actor.orgId))
      .orderBy(desc(orgLearnings.createdAt))
      .limit(10);
    const learnings = learningRows.map((l) => l.content);

    const prompt = `Responda em português (pt-BR). Company briefing: ${JSON.stringify(briefing ?? {})}\nAprendizados de ciclos anteriores: ${JSON.stringify(learnings)}\nOperation snapshot: ${JSON.stringify(
      { systems: snapshot.systems, processes: snapshot.processes, datasets: snapshot.datasets.map((d) => ({ key: d.key, columns: d.columns, rowCount: d.rowCount })) },
    )}`;

    const { object } = await ctx.model.generateObject({
      task: "reason",
      schema: discoverySchema,
      system: AUDIT_SYSTEM,
      prompt,
      db: ctx.db,
      orgId: ctx.actor.orgId,
      runId: state.runId,
      mock: () => {
        const byLoops = [...snapshot.processes].sort((a, b) => {
          const la = a.steps.filter((s) => s.loopsBackTo).length;
          const lb = b.steps.filter((s) => s.loopsBackTo).length;
          return lb - la;
        });
        return {
          summary: `Operação mapeada: ${snapshot.systems.length} sistemas, ${snapshot.processes.length} processos, ${snapshot.datasets.length} bases de dados.`,
          keySystems: snapshot.systems.map((s) => s.name).slice(0, 5),
          suspectedBottlenecks: byLoops
            .filter((p) => p.steps.some((s) => s.loopsBackTo))
            .map((p) => `${p.name} tem retrabalho (loops entre etapas)`),
        };
      },
    });

    const summary = `${object.summary}${learnings.length ? ` Considerando ${learnings.length} aprendizados de ciclos anteriores.` : ""}`;
    return {
      next: "map",
      state: {
        ...state,
        snapshot,
        discovery: object,
        learnings,
        stepSummaries: { ...state.stepSummaries, discover: summary },
        log: [...state.log, `discover: ${summary}`],
      },
    };
  },
};
