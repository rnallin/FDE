import Link from "next/link";
import { getActor } from "@/lib/session";
import { listRuns } from "@/lib/services/runs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const STATUS: Record<string, { label: string; variant: "secondary" | "warning" | "success" | "destructive" }> = {
  running: { label: "Rodando", variant: "warning" },
  awaiting_approval: { label: "Aguardando aprovação", variant: "warning" },
  done: { label: "Concluída", variant: "success" },
  failed: { label: "Falhou", variant: "destructive" },
};

export default async function RunsPage() {
  const actor = await getActor();
  const rows = await listRuns(actor);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Auditorias</h1>
      <Card>
        <CardContent className="p-0">
          {rows.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">
              Nenhuma auditoria ainda.
            </p>
          ) : (
            <ul className="divide-y">
              {rows.map((r) => (
                <li key={r.id}>
                  <Link
                    href={`/app/runs/${r.id}`}
                    className="flex items-center justify-between px-6 py-4 hover:bg-neutral-50"
                  >
                    <span className="font-mono text-sm">{r.id.slice(0, 8)}</span>
                    <Badge variant={STATUS[r.status]?.variant ?? "secondary"}>
                      {STATUS[r.status]?.label ?? r.status}
                    </Badge>
                    <span className="text-sm text-neutral-500">
                      {r.createdAt.toLocaleString("pt-BR")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
