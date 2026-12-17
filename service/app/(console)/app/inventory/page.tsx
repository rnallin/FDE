import { getActor } from "@/lib/session";
import { getAiInventory } from "@/lib/services/policies";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const LEVEL: Record<number, string> = { 1: "L1 — allowlist", 2: "L2 — aprovação", 3: "L3 — autônomo" };

export default async function InventoryPage() {
  const actor = await getActor();
  const inv = await getAiInventory(actor);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Inventário de IA</h1>
        <p className="text-sm text-neutral-600">
          Tudo que pode agir na sua operação: conectores, ferramentas, agentes e
          chaves — e os eventos de segurança dos últimos 30 dias.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Eventos de segurança (30d)</CardTitle></CardHeader>
          <CardContent className="flex gap-6 text-2xl font-bold">
            <span>{inv.securityEvents.injections}<span className="ml-1 text-xs font-normal text-neutral-500">injeções</span></span>
            <span>{inv.securityEvents.policyDenies}<span className="ml-1 text-xs font-normal text-neutral-500">bloqueios de política</span></span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">API keys</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-1 text-sm">
              {inv.apiKeys.map((k) => (
                <li key={k.id} className="flex items-center gap-2">
                  <code className="text-xs">{k.prefix}…</code>
                  <span>{k.name}</span>
                  <Badge variant="secondary">{k.role}</Badge>
                  {k.revokedAt && <Badge variant="destructive">revogada</Badge>}
                  <span className="ml-auto text-xs text-neutral-500">
                    {k.lastUsedAt ? `uso ${new Date(k.lastUsedAt).toLocaleDateString("pt-BR")}` : "nunca usada"}
                  </span>
                </li>
              ))}
              {inv.apiKeys.length === 0 && <li className="text-neutral-500">Nenhuma chave.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Conectores e ferramentas</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {inv.connectors.map((c) => (
            <div key={c.connector} className="rounded-md border p-3">
              <div className="flex items-center gap-2">
                <span className="font-medium">{c.connector}</span>
                <Badge variant="secondary">{c.type}</Badge>
                <Badge variant={c.mode === "write" ? "warning" : "info"}>{c.mode}</Badge>
                <Badge variant={c.status === "active" ? "success" : "secondary"}>{c.status}</Badge>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {c.tools.map((t) => (
                  <Badge key={t.name} variant={t.kind === "write" ? "warning" : "outline"}>
                    {t.name}
                  </Badge>
                ))}
                {c.tools.length === 0 && <span className="text-xs text-neutral-400">sem ferramentas</span>}
              </div>
            </div>
          ))}
          {inv.connectors.length === 0 && <p className="text-sm text-neutral-500">Nenhum conector.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="text-base">Agentes em produção</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {inv.agents.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{a.automationKey}</span>
                <Badge variant={a.status === "active" ? "success" : "secondary"}>{a.status}</Badge>
                <Badge variant="info">{LEVEL[a.autonomyLevel] ?? `L${a.autonomyLevel}`}</Badge>
                {Array.isArray(a.allowedActions) && a.allowedActions.length > 0 && (
                  <span className="text-xs text-neutral-500">
                    allowlist: {(a.allowedActions as string[]).join(", ")}
                  </span>
                )}
              </li>
            ))}
            {inv.agents.length === 0 && <li className="text-neutral-500">Nenhum agente.</li>}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
