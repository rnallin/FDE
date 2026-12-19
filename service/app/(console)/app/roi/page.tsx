import { getActor } from "@/lib/session";
import { roiSummary } from "@/lib/services/runs";
import { listBudgets, monthlyLlmSpend } from "@/lib/services/settings";
import { minutesRange } from "@/lib/audit/process";
import { brl, num, usd } from "@/lib/format";
import { can } from "@/lib/governance/rbac";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BudgetForm } from "./budget-form";

const STATUS_VARIANT = { ok: "success", alerta: "warning", estourado: "destructive" } as const;

export default async function RoiPage() {
  const actor = await getActor();
  const [roi, budgets, month] = await Promise.all([
    roiSummary(actor),
    listBudgets(actor),
    monthlyLlmSpend(actor),
  ]);
  const value = minutesRange(roi.valueBrl);
  const editable = can(actor.role, "members:manage");
  const maxHours = Math.max(1, ...roi.byDepartment.map((d) => d.hoursSaved));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">ROI</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Últimos 30 dias. As horas vêm do teste mais recente de cada automação com o histórico da sua
          empresa: itens resolvidos sem pessoa × minutos por item do mapeamento. São capacidade
          liberada e só viram caixa se forem realocadas ou evitarem contratação. O valor usa custo-hora de {brl(roi.hourlyCost.valueBrl, 2)} (fonte:{" "}
          {roi.hourlyCost.source}) e faixa de ±20% nos tempos, que é premissa.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Itens resolvidos sem pessoa", String(roi.itemsProcessed)],
          ["Horas liberadas", `${num(roi.hoursSaved)}h`],
          ["Valor dessas horas", brl(roi.valueBrl), `${brl(value.low)} a ${brl(value.high)}`],
          ["Custo de LLM", usd(roi.llmCostUsd)],
        ].map(([label, v, note]) => (
          <Card key={label}>
            <CardHeader>
              <CardTitle className="text-sm text-neutral-500">{label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{v}</p>
              {note && <p className="text-xs text-neutral-500">{note}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Custo por item</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <div className="text-sm text-neutral-500">Custo de modelo por item automatizado</div>
            <div className="text-xl font-bold">
              {roi.costPerAutomatedItemBrl != null ? brl(roi.costPerAutomatedItemBrl, 2) : "—"}
            </div>
          </div>
          <div>
            <div className="text-sm text-neutral-500">Custo manual liberado por item</div>
            <div className="text-xl font-bold">
              {roi.manualCostPerItemBrl != null ? brl(roi.manualCostPerItemBrl, 2) : "—"}
            </div>
          </div>
          <div>
            <div className="text-sm text-neutral-500">Diferença bruta por item</div>
            <div className="text-xl font-bold">
              {roi.grossPerItemBrl != null ? brl(roi.grossPerItemBrl, 2) : "—"}
            </div>
          </div>
          <p className="text-xs text-neutral-500 sm:col-span-3">
            A diferença não desconta a supervisão humana nem a assinatura da plataforma. Câmbio de{" "}
            {brl(roi.usdBrl.value, 2)} por dólar ({roi.usdBrl.source}).
          </p>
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
                  {d.items} itens · {num(d.hoursSaved)}h · {usd(d.spendUsd)}
                  {d.budgetUsd != null && ` de ${usd(d.budgetUsd)} no mês`}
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
                    style={{
                      width: `${d.budgetUsd > 0 ? Math.min(100, (d.spendUsd / d.budgetUsd) * 100) : 100}%`,
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Orçamentos de LLM</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-neutral-600">
            O orçamento <strong>Geral</strong> vale para a empresa toda; os outros, para o
            departamento. No limite, novas chamadas de modelo param até o mês seguinte.
            {month &&
              ` Este mês: ${usd(month.spendUsd)} de ${usd(month.limitUsd)}${month.isPlatformCap ? " (teto da plataforma, sem a chave da sua empresa)" : ""}.`}
          </p>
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
