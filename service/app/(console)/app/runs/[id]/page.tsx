import Link from "next/link";
import { notFound } from "next/navigation";
import { getActor } from "@/lib/session";
import { getRun } from "@/lib/services/runs";
import type { RunState, NodeId } from "@/lib/harness/types";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle2, Circle, PauseCircle, XCircle } from "lucide-react";

const ORDER: NodeId[] = [
  "discover",
  "map",
  "diagnose",
  "prioritize",
  "approve_plan",
  "design",
  "eval",
  "approve_deploy",
  "deploy",
  "observe",
  "improve",
  "done",
];

const LABEL: Record<NodeId, string> = {
  discover: "Discover",
  map: "Map",
  diagnose: "Diagnose",
  prioritize: "Prioritize",
  approve_plan: "Aprovar plano",
  design: "Design",
  eval: "Eval",
  approve_deploy: "Aprovar deploy",
  deploy: "Deploy",
  observe: "Observe",
  improve: "Improve",
  done: "Concluído",
};

export default async function RunPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getActor();
  const { id } = await params;
  const run = await getRun(actor, id);
  if (!run) notFound();
  const state = run.state as RunState;
  const doneNodes = new Set(run.steps.map((s) => s.node));
  const curIdx = ORDER.indexOf((run.currentNode as NodeId) ?? "done");

  const stepMs = new Map<string, number>();
  for (const s of run.steps) {
    if (s.finishedAt && s.startedAt) {
      stepMs.set(s.node, s.finishedAt.getTime() - s.startedAt.getTime());
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <h1 className="text-2xl font-bold">Auditoria {run.id.slice(0, 8)}</h1>
        <Badge variant="secondary">{run.status}</Badge>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Loop</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-2">
              {ORDER.map((n, i) => {
                const done = doneNodes.has(n) || i < curIdx;
                const current = run.status !== "done" && i === curIdx;
                const failed =
                  run.status === "failed" && i === curIdx;
                const step = run.steps.find((s) => s.node === n);
                const summary = (step?.output as { summary?: string } | null)
                  ?.summary;
                const icon = failed ? (
                  <XCircle className="h-4 w-4 text-red-500" />
                ) : done ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : current ? (
                  run.status === "awaiting_approval" ? (
                    <PauseCircle className="h-4 w-4 text-amber-500" />
                  ) : (
                    <Circle className="h-4 w-4 animate-pulse text-sky-500" />
                  )
                ) : (
                  <Circle className="h-4 w-4 text-neutral-300" />
                );
                return (
                  <li
                    key={n}
                    className={`rounded-lg border p-3 ${
                      current ? "border-sky-200 bg-sky-50/50" : "border-neutral-100"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {icon}
                      <span
                        className={
                          done || current ? "font-medium" : "text-neutral-400"
                        }
                      >
                        {LABEL[n]}
                      </span>
                      {current && run.status === "running" && (
                        <span className="text-xs text-sky-600">Pensando…</span>
                      )}
                      {current && run.status === "awaiting_approval" && (
                        <Button size="sm" variant="outline" asChild className="ml-auto">
                          <Link href="/app/approvals">Aguardando aprovação →</Link>
                        </Button>
                      )}
                      {failed && (
                        <span className="ml-auto text-xs text-red-600">
                          {step?.error}
                        </span>
                      )}
                      {done && stepMs.has(n) && (
                        <span className="ml-auto text-xs text-neutral-400">
                          Pensou por {((stepMs.get(n) ?? 0) / 1000).toFixed(1)}s
                        </span>
                      )}
                    </div>
                    {done && summary && (
                      <p className="mt-1 pl-7 text-xs text-neutral-600">
                        {summary}
                      </p>
                    )}
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Log</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1 font-mono text-xs text-neutral-600">
              {(state.log ?? []).map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
            {state.discovery && (
              <p className="mt-4 border-t pt-4 text-sm">
                {state.discovery.summary}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
