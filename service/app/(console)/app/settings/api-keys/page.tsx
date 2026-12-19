import { headers } from "next/headers";
import { getActor } from "@/lib/session";
import { listApiKeys } from "@/lib/services/team";
import { can } from "@/lib/governance/rbac";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CreateKeyForm, KeyRow } from "./key-forms";
import { McpSnippet } from "./mcp-snippet";

export default async function ApiKeysPage() {
  const actor = await getActor();
  const keys = await listApiKeys(actor);
  const canManage = can(actor.role, "connectors:manage");
  // browsers send no Origin header on page loads, so fall back to the host
  const host = (await headers()).get("host");
  const origin =
    process.env.BETTER_AUTH_URL || (host ? `http${host.startsWith("localhost") ? "" : "s"}://${host}` : "");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">API keys</h1>
      <Card>
        <CardContent className="p-0">
          {keys.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">Nenhuma chave.</p>
          ) : (
            <ul className="divide-y">
              {keys.map((k) => (
                <KeyRow key={k.id} k={k} canManage={canManage} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Criar chave</CardTitle>
          </CardHeader>
          <CardContent>
            <CreateKeyForm />
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Servidor MCP</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-neutral-600">
            Endpoint: <code className="rounded bg-neutral-100 px-1">{origin || "<origin>"}/api/mcp</code>
          </p>
          <McpSnippet origin={origin || "<origin>"} />
          <p className="text-xs text-neutral-500">
            Decisões de aprovação não são expostas via MCP — aprove no console.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
