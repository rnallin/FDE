import { getActor } from "@/lib/session";
import { roiSummary } from "@/lib/services/runs";
import { listBudgets } from "@/lib/services/settings";
import { can } from "@/lib/governance/rbac";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetForm } from "./budget-form";

const STATUS_VARIANT = { ok: "success", alerta: "warning", estourado: "destructive" } as const;

export default async function RoiPage() {
  const actor = await getActor();
  const roi = await roiSummary(actor);
  const budgets = await listBudgets(actor);
  const editable = can(actor.role, "members:manage");
  const maxHours = Math.max(1, ...roi.byDepartment.map((d) => d.hoursSaved));
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">ROI</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Itens processados", String(roi.itemsProcessed)],
          ["Horas economizadas", `${roi.hoursSaved.toFixed(1)}h`],
          ["Valor estimado", `R$ ${roi.valueBrl.toFixed(0)}`],
          ["Custo de LLM", `$ ${roi.llmCostUsd.toFixed(4)}`],
        ].map(([label, v]) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle className="text-sm text-neutral-500">{label}</CardTitle>
            </CardHeader>
            <CardContent className="text-2xl font-bold">{v}</CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Economia unitária</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="text-sm text-neutral-500">Custo por item automatizado</div>
            <div className="text-xl font-bold">
              {roi.costPerAutomatedItemBrl != null ? `R$ ${roi.costPerAutomatedItemBrl.toFixed(2)}` : "—"}
            </div>
          </div>
          <div>
            <div className="text-sm text-neutral-500">Custo manual por item</div>
            <div className="text-xl font-bold">
              {roi.manualCostPerItemBrl != null ? `R$ ${roi.manualCostPerItemBrl.toFixed(2)}` : "—"}
            </div>
          </div>
          <div>
            <div className="text-sm text-neutral-500">Economia por item</div>
            <div className="text-xl font-bold text-emerald-700">
              {roi.savingsPerItemBrl != null ? `R$ ${roi.savingsPerItemBrl.toFixed(2)}` : "—"}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Por departamento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {roi.byDepartment.length === 0 && (
            <p className="text-sm text-neutral-500">Sem dados ainda.</p>
          )}
          {roi.byDepartment.map((d) => (
            <div key={d.department}>
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2">
                  {d.department}
                  {d.budgetStatus && (
                    <Badge variant={STATUS_VARIANT[d.budgetStatus]}>{d.budgetStatus}</Badge>
                  )}
                </span>
                <span>
                  {d.items} itens · {d.hoursSaved.toFixed(1)}h · ${d.spendUsd.toFixed(2)}
                  {d.budgetUsd != null && ` / $${d.budgetUsd.toFixed(0)}`}
                </span>
              </div>
              <div className="mt-1 h-2 rounded bg-neutral-100">
                <div
                  className="h-2 rounded bg-neutral-900"
                  style={{ width: `${(d.hoursSaved / maxHours) * 100}%` }}
                />
              </div>
              {d.budgetUsd != null && (
                <div className="mt-1 h-1 rounded bg-neutral-100">
                  <div
                    className={`h-1 rounded ${d.budgetStatus === "estourado" ? "bg-red-500" : d.budgetStatus === "alerta" ? "bg-amber-500" : "bg-emerald-500"}`}
                    style={{ width: `${Math.min(100, (d.spendUsd / d.budgetUsd) * 100)}%` }}
                  />
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Orçamentos de LLM por departamento</CardTitle>
        </CardHeader>
        <CardContent>
          <BudgetForm budgets={budgets} editable={editable} />
        </CardContent>
      </Card>

      {roi.anomalies.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Anomalias</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 text-sm text-amber-700">
              {roi.anomalies.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
