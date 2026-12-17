import { getActor } from "@/lib/session";
import { listMembers, listInvitations } from "@/lib/services/team";
import { can } from "@/lib/governance/rbac";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InviteForm, MemberRow } from "./team-forms";

export default async function TeamPage() {
  const actor = await getActor();
  const members = await listMembers(actor);
  const invites = await listInvitations(actor);
  const canManage = can(actor.role, "members:manage");
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Equipe</h1>
      <Card>
        <CardHeader>
          <CardTitle>Membros</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y">
            {members.map((m) => (
              <MemberRow key={m.id} member={m} canManage={canManage} isSelf={m.userId === actor.id} />
            ))}
          </ul>
        </CardContent>
      </Card>
      {invites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Convites</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <ul className="divide-y">
              {invites.map((i) => (
                <li key={i.id} className="flex items-center justify-between px-6 py-3 text-sm">
                  <span>{i.email}</span>
                  <Badge variant="secondary">{i.status}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Convidar</CardTitle>
          </CardHeader>
          <CardContent>
            <InviteForm />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
