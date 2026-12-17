import { getActor } from "@/lib/session";
import { listAudit } from "@/lib/services/runs";
import { Card, CardContent } from "@/components/ui/card";
import { AuditTable } from "./audit-table";

export default async function AuditPage() {
  const actor = await getActor();
  const rows = await listAudit(actor, 200);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Trilha de auditoria</h1>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <AuditTable rows={JSON.parse(JSON.stringify(rows))} />
        </CardContent>
      </Card>
    </div>
  );
}
