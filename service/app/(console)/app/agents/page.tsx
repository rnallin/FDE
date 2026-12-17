import { getActor } from "@/lib/session";
import { listAgents, listEvalResults } from "@/lib/services/runs";
import { can } from "@/lib/governance/rbac";
import { AGENT_PACKS } from "@/lib/packs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AgentToggle } from "./agent-toggle";
import { AutonomySelect } from "./autonomy-select";

const STATUS: Record<string, string> = {
  shadow: "Sombra",
  active: "Ativo",
  paused: "Pausado",
};

export default async function AgentsPage() {
  const actor = await getActor();
  const [rows, evals] = await Promise.all([
    listAgents(actor),
    listEvalResults(actor),
  ]);
  const canUpdate = can(actor.role, "opportunities:update");
  const canAutonomy = can(actor.role, "approvals:decide");
  const bestPassAtK = Math.max(0, ...evals.map((e) => Number(e.passAtK)));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Agentes</h1>

      <div>
        <h2 className="mb-2 text-lg font-semibold">
          Catálogo de agentes por departamento
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AGENT_PACKS.map((p) => (
            <Card key={p.department}>
              <CardHeader className="space-y-0 pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{p.department}</CardTitle>
                  <Badge
                    variant={p.status === "Disponível" ? "success" : "secondary"}
                  >
                    {p.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="text-sm">
                <ul className="list-disc space-y-0.5 pl-4 text-neutral-700">
                  {p.capabilities.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-neutral-500">
                  Sistemas típicos: {p.systems.join(", ")}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agentes deployados</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">
              Nenhum agente deployado ainda.
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-6 py-4"
                >
                  <div>
                    <p className="font-mono text-sm">{a.automationKey}</p>
                    <p className="text-xs text-neutral-500">
                      {a.createdAt.toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge
                      variant={a.status === "active" ? "success" : "secondary"}
                    >
                      {STATUS[a.status] ?? a.status}
                    </Badge>
                    <AutonomySelect
                      id={a.id}
                      level={a.autonomyLevel}
                      allowedActions={(a.allowedActions as string[]) ?? []}
                      editable={canAutonomy}
                      l3Eligible={bestPassAtK >= 0.95}
                    />
                    {canUpdate && a.status !== "shadow" && (
                      <AgentToggle
                        id={a.id}
                        next={a.status === "active" ? "paused" : "active"}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
