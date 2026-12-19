import { getActor } from "@/lib/session";
import { can } from "@/lib/governance/rbac";
import { getMonitor, kpiHistory, listAlerts } from "@/lib/services/monitoring";
import { DRIFT_RULES } from "@/lib/monitoring/drift";
import { dateTime, day, pct } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AcknowledgeButton, MonitorForm } from "./monitor-forms";

const KPI_STATUS = {
  ok: ["Estável", "secondary"],
  better: ["Melhorou", "success"],
  worse: ["Piorou", "destructive"],
  insufficient_data: ["Poucos dados", "outline"],
  no_baseline: ["Sem base", "outline"],
} as const;

export default async function MonitoringPage() {
  const actor = await getActor();
  const [monitor, kpis, alerts] = await Promise.all([
    getMonitor(actor),
    kpiHistory(actor),
    listAlerts(actor),
  ]);
  const canAcknowledge = can(actor.role, "opportunities:update");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Monitoramento</h1>
        <p className="mt-1 text-sm text-neutral-600">
          O Forward mede a operação todo dia e avisa quando um indicador piora em relação ao último
          State of Work.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Agenda</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {monitor?.enabled ? (
            <p className="text-sm text-neutral-600">
              Próxima verificação a partir de {dateTime(monitor.nextCheckAt)}.{" "}
              {monitor.nextReauditAt
                ? `Próxima reauditoria a partir de ${dateTime(monitor.nextReauditAt)}.`
                : "Reauditoria automática desligada."}
            </p>
          ) : (
            <p className="text-sm text-neutral-600">O monitoramento está desligado.</p>
          )}
          <MonitorForm
            initial={{
              enabled: monitor?.enabled ?? false,
              reauditEvery: monitor?.reauditEvery ?? "never",
              hasSlack: monitor?.hasSlack ?? false,
            }}
            editable={can(actor.role, "policies:manage")}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Alertas</CardTitle>
        </CardHeader>
        <CardContent>
          {alerts.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhum alerta.</p>
          ) : (
            <ul className="divide-y">
              {alerts.map((a) => (
                <li key={a.id} className="flex items-start gap-4 py-3">
                  <Badge
                    variant={
                      a.status === "acknowledged"
                        ? "secondary"
                        : a.severity === "critical"
                          ? "destructive"
                          : "warning"
                    }
                  >
                    {a.status === "acknowledged"
                      ? "Visto"
                      : a.severity === "critical"
                        ? "Crítico"
                        : "Atenção"}
                  </Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{a.title}</p>
                    <p className="text-sm text-neutral-600">{a.message}</p>
                    <p className="mt-1 text-xs text-neutral-500">{dateTime(a.createdAt)}</p>
                  </div>
                  {a.status === "open" && canAcknowledge && <AcknowledgeButton id={a.id} />}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Indicadores</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {kpis.length === 0 ? (
            <p className="text-sm text-neutral-500">
              Nenhuma medição ainda. A primeira sai na próxima verificação, se os conectores tiverem
              os dados do pack.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b text-left text-xs text-neutral-500">
                  <tr>
                    {["Indicador", "Agora", "Referência", "Primeira medição (90 dias)", "Registros", "Situação"].map(
                      (h) => (
                        <th key={h} className="py-2 pr-4 font-medium">
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {kpis.map((k) => {
                    const [label, variant] = KPI_STATUS[k.status];
                    return (
                      <tr key={k.kpi}>
                        <td className="py-2 pr-4 font-medium">{k.label}</td>
                        <td className="py-2 pr-4">{pct(k.value)}</td>
                        <td className="py-2 pr-4 text-neutral-600">
                          {k.baseline === null
                            ? "—"
                            : `${pct(k.baseline)} (${k.baselineVersion ? `State of Work v${k.baselineVersion}` : "mínimo"})`}
                        </td>
                        <td className="py-2 pr-4 text-neutral-600">
                          {pct(k.series[0].value)} em {day(k.series[0].date)}
                        </td>
                        <td className="py-2 pr-4 text-neutral-600">{k.sampleSize}</td>
                        <td className="py-2 pr-4">
                          <Badge variant={variant}>{label}</Badge>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-neutral-500">
            Só conta como mudança uma diferença de pelo menos{" "}
            {DRIFT_RULES.minChange * 100} pontos percentuais, com 95% de confiança e no mínimo{" "}
            {DRIFT_RULES.minSample} registros de cada lado. Esses limites são premissas do Forward.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
