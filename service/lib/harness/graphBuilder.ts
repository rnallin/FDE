import { and, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { graphNodes, graphEdges } from "@/lib/db/schema";
import type { ConnectorSnapshot, ProcessSnapshot } from "@/lib/connectors/types";
import type { Actor } from "@/lib/governance/rbac";
import type { ProcessStats } from "./types";

type NodeKind = typeof graphNodes.$inferInsert.kind;

export async function upsertNode(
  db: Db,
  args: {
    orgId: string;
    runId?: string;
    kind: NodeKind;
    key: string;
    label: string;
    props?: unknown;
  },
): Promise<string> {
  const [existing] = await db
    .select({ id: graphNodes.id })
    .from(graphNodes)
    .where(
      and(
        eq(graphNodes.orgId, args.orgId),
        eq(graphNodes.kind, args.kind),
        eq(graphNodes.key, args.key),
      ),
    )
    .limit(1);
  if (existing) return existing.id;
  const [row] = await db
    .insert(graphNodes)
    .values({
      orgId: args.orgId,
      runId: args.runId ?? null,
      kind: args.kind,
      key: args.key,
      label: args.label,
      props: (args.props ?? null) as object,
    })
    .onConflictDoNothing()
    .returning({ id: graphNodes.id });
  if (row) return row.id;
  const [again] = await db
    .select({ id: graphNodes.id })
    .from(graphNodes)
    .where(
      and(
        eq(graphNodes.orgId, args.orgId),
        eq(graphNodes.kind, args.kind),
        eq(graphNodes.key, args.key),
      ),
    )
    .limit(1);
  return again.id;
}

async function edge(
  db: Db,
  args: {
    orgId: string;
    fromId: string;
    toId: string;
    kind: typeof graphEdges.$inferInsert.kind;
    props?: unknown;
  },
): Promise<void> {
  await db.insert(graphEdges).values({
    orgId: args.orgId,
    fromId: args.fromId,
    toId: args.toId,
    kind: args.kind,
    props: (args.props ?? null) as object,
  });
}

export function processStats(p: ProcessSnapshot): ProcessStats {
  const loopEdges = p.steps.filter((s) => s.loopsBackTo).length;
  const loopTargets = new Set(
    p.steps.filter((s) => s.loopsBackTo).map((s) => s.loopsBackTo),
  ).size;
  const stepsByBucket: Record<string, number> = {};
  const minutesByBucket: Record<string, number> = {};
  for (const s of p.steps) {
    const b = s.bucket ?? "human";
    stepsByBucket[b] = (stepsByBucket[b] ?? 0) + 1;
    minutesByBucket[b] = (minutesByBucket[b] ?? 0) + s.minutes;
  }
  const automatable =
    (stepsByBucket.plain_code ?? 0) +
    (stepsByBucket.agent ?? 0) +
    (stepsByBucket.delete ?? 0);
  return {
    totalSteps: p.steps.length,
    loopEdges,
    loopTargets,
    automatableSteps: automatable,
    humanSteps: stepsByBucket.human ?? 0,
    deleteCandidates: stepsByBucket.delete ?? 0,
    straightThroughRate: p.steps.length
      ? Math.round((automatable / p.steps.length) * 100)
      : 0,
    totalMinutes: p.steps.reduce((s, x) => s + x.minutes, 0),
    minutesByBucket,
    stepsByBucket,
  };
}

export async function buildGraph(
  db: Db,
  actor: Actor,
  runId: string,
  snapshot: ConnectorSnapshot,
): Promise<Record<string, ProcessStats>> {
  const orgId = actor.orgId;
  const stats: Record<string, ProcessStats> = {};
  const systemIds = new Map<string, string>();
  const roleIds = new Map<string, string>();

  for (const sys of snapshot.systems) {
    systemIds.set(
      sys.name,
      await upsertNode(db, {
        orgId,
        runId,
        kind: "system",
        key: sys.key,
        label: sys.name,
        props: { kind: sys.kind },
      }),
    );
  }
  for (const role of snapshot.roles) {
    roleIds.set(
      role.name,
      await upsertNode(db, {
        orgId,
        runId,
        kind: "role",
        key: role.key,
        label: role.name,
        props: { system: role.system },
      }),
    );
  }
  for (const ds of snapshot.datasets) {
    await upsertNode(db, {
      orgId,
      runId,
      kind: "data_asset",
      key: ds.key,
      label: ds.name,
      props: {
        system: ds.system,
        columns: ds.columns,
        rowCount: ds.rowCount,
      },
    });
  }

  for (const proc of snapshot.processes) {
    stats[proc.key] = processStats(proc);
    const procId = await upsertNode(db, {
      orgId,
      runId,
      kind: "process",
      key: proc.key,
      label: proc.name,
      props: { volumePerMonth: proc.volumePerMonth, stats: stats[proc.key] },
    });
    let prevStepId: string | null = null;
    const stepNodeIds = new Map<string, string>();
    for (const s of proc.steps) {
      const nodeId = await upsertNode(db, {
        orgId,
        runId,
        kind: "step",
        key: `${proc.key}:${s.id}`,
        label: s.name,
        props: { system: s.system, owner: s.owner, minutes: s.minutes, bucket: s.bucket },
      });
      stepNodeIds.set(s.id, nodeId);
      await edge(db, {
        orgId,
        fromId: nodeId,
        toId: procId,
        kind: "step_of",
      });
      if (prevStepId) {
        await edge(db, { orgId, fromId: prevStepId, toId: nodeId, kind: "next" });
      }
      const sysId = systemIds.get(s.system);
      if (sysId) {
        await edge(db, { orgId, fromId: nodeId, toId: sysId, kind: "runs_on" });
      }
      const roleId = roleIds.get(s.owner);
      if (roleId) {
        await edge(db, { orgId, fromId: nodeId, toId: roleId, kind: "owned_by" });
      }
      prevStepId = nodeId;
    }
    for (const s of proc.steps) {
      if (s.loopsBackTo && stepNodeIds.has(s.loopsBackTo)) {
        await edge(db, {
          orgId,
          fromId: stepNodeIds.get(s.id)!,
          toId: stepNodeIds.get(s.loopsBackTo)!,
          kind: "loops_back_to",
        });
      }
    }
  }
  return stats;
}
