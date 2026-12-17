import { getActor } from "@/lib/session";
import { listApprovals } from "@/lib/services/runs";
import { can } from "@/lib/governance/rbac";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DecideButtons } from "./decide-buttons";

const STATUS: Record<string, { label: string; variant: "warning" | "success" | "destructive" | "secondary" }> = {
  pending: { label: "Pendente", variant: "warning" },
  approved: { label: "Aprovada", variant: "success" },
  rejected: { label: "Rejeitada", variant: "destructive" },
  expired: { label: "Expirada", variant: "secondary" },
};

export default async function ApprovalsPage() {
  const actor = await getActor();
  const rows = await listApprovals(actor);
  const canDecide = can(actor.role, "approvals:decide");
  const pending = rows.filter((r) => r.status === "pending");
  const history = rows.filter((r) => r.status !== "pending");

  const Row = ({ a }: { a: (typeof rows)[number] }) => (
    <li className="flex items-center justify-between px-6 py-4">
      <div>
        <p className="text-sm font-medium">{a.summary}</p>
        <p className="text-xs text-neutral-500">
          {a.subjectType} · pedida em {a.requestedAt.toLocaleString("pt-BR")} ·
          expira {a.expiresAt.toLocaleString("pt-BR")}
        </p>
      </div>
      <div className="flex items-center gap-3">
        <Badge variant={STATUS[a.status]?.variant ?? "secondary"}>
          {STATUS[a.status]?.label ?? a.status}
        </Badge>
        {a.status === "pending" && canDecide && <DecideButtons id={a.id} />}
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Aprovações</h1>
      <Card>
        <CardHeader>
          <CardTitle>Pendentes ({pending.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {pending.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">Nada pendente.</p>
          ) : (
            <ul className="divide-y">{pending.map((a) => <Row key={a.id} a={a} />)}</ul>
          )}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Histórico</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {history.length === 0 ? (
            <p className="p-6 text-sm text-neutral-500">Sem histórico.</p>
          ) : (
            <ul className="divide-y">{history.map((a) => <Row key={a.id} a={a} />)}</ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
