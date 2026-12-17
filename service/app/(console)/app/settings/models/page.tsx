import { getActor } from "@/lib/session";
import { getModelSettings } from "@/lib/services/settings";
import { can } from "@/lib/governance/rbac";
import { ModelForm } from "./model-form";

export default async function ModelsPage() {
  const actor = await getActor();
  const settings = await getModelSettings(actor);
  const editable = can(actor.role, "members:manage");
  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Modelos de IA</h1>
        <p className="text-sm text-neutral-600">
          Traga sua própria chave (BYO model) — ela tem precedência sobre as
          variáveis de ambiente. A chave é criptografada e nunca é exibida.
        </p>
      </div>
      <ModelForm
        editable={editable}
        initial={{
          modelProvider: settings?.modelProvider ?? null,
          hasKey: settings?.hasKey ?? false,
          keySuffix: settings?.keySuffix ?? null,
          modelReason: settings?.modelReason ?? "",
          modelClassify: settings?.modelClassify ?? "",
          hourlyCostBrl: settings?.hourlyCostBrl?.toString() ?? "",
        }}
      />
    </div>
  );
}
