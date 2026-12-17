import { getActor } from "@/lib/session";
import { listPolicies } from "@/lib/services/policies";
import { can } from "@/lib/governance/rbac";
import { PolicyManager } from "./policy-manager";

export default async function PoliciesPage() {
  const actor = await getActor();
  const rows = await listPolicies(actor);
  const editable = can(actor.role, "policies:manage");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Políticas de guarda</h1>
        <p className="text-sm text-neutral-600">
          Regras JSON avaliadas antes de cada ação de agente. Precedência:
          deny &gt; require_approval &gt; allow.
        </p>
      </div>
      <PolicyManager policies={rows} editable={editable} />
    </div>
  );
}
