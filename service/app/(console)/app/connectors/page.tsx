import { getActor } from "@/lib/session";
import { listConnectors } from "@/lib/services/connectors";
import { can } from "@/lib/governance/rbac";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConnectorForms, ConnectorRowActions } from "./connector-forms";

const TYPE_LABEL: Record<string, string> = {
  demo: "Demo",
  csv: "CSV",
  postgres: "Postgres",
  openapi: "OpenAPI",
  mcp: "MCP",
};

export default async function ConnectorsPage() {
  const actor = await getActor();
  const rows = await listConnectors(actor);
  const canManage = can(actor.role, "connectors:manage");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Conectores</h1>
      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">
              Nenhum conector. Adicione um abaixo.
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((c) => (
                <li key={c.id} className="flex items-center justify-between px-6 py-4">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary">{TYPE_LABEL[c.type] ?? c.type}</Badge>
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-neutral-500">
                        {c.createdAt.toLocaleString("pt-BR")}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={c.mode === "write" ? "warning" : "outline"}>
                      {c.mode === "write" ? "read/write" : "read-only"}
                    </Badge>
                    <ConnectorRowActions id={c.id} canManage={canManage} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Adicionar conector</CardTitle>
          </CardHeader>
          <CardContent>
            <ConnectorForms />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
