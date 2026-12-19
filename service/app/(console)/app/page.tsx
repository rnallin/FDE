import Link from "next/link";
import { getActor } from "@/lib/session";
import { overview, listLearnings } from "@/lib/services/runs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StartAuditButton } from "./start-audit";
import { can } from "@/lib/governance/rbac";
import { minutesRange } from "@/lib/audit/process";
import { brl, num } from "@/lib/format";

const STATUS_LABEL: Record<string, string> = {
  running: "Rodando",
  awaiting_approval: "Aguardando aprovação",
  done: "Concluída",
  failed: "Falhou",
};

export default async function OverviewPage() {
  const actor = await getActor();
  const [ov, learnings] = await Promise.all([
    overview(actor),
    listLearnings(actor, 100),
  ]);

  if (!ov.briefing && ov.connectorCount === 0) {
    return (
      <div className="mx-auto max-w-lg py-24 text-center">
        <h1 className="text-2xl font-bold">Bem-vindo ao Forward</h1>
        <p className="mt-3 text-neutral-600">
          Conte sobre sua operação e conecte suas fontes para o agente mapear a
          empresa e propor automações.
        </p>
        <Button className="mt-6" asChild>
          <Link href="/app/onboarding">Começar onboarding</Link>
        </Button>
      </div>
    );
  }

  const addressable = ov.topOpportunities.reduce((s, o) => s + Number(o.monthlyValueBrl), 0);
  const range = minutesRange(addressable);

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Visão geral</h1>
        <div className="flex items-center gap-3">
          {ov.latestRun && (
            <Badge variant="secondary">
              Última auditoria: {STATUS_LABEL[ov.latestRun.status]}
            </Badge>
          )}
          {can(actor.role, "runs:create") && <StartAuditButton />}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-neutral-500">Horas liberadas no teste</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">
            {num(ov.roi.hoursSaved)}h
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-neutral-500">
              Custo endereçável/mês (top {ov.topOpportunities.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold">{brl(addressable)}</p>
            <p className="text-xs text-neutral-500">
              {brl(range.low)} a {brl(range.high)}, antes da taxa de captura. Custo-hora:{" "}
              {brl(ov.roi.hourlyCost.valueBrl)} ({ov.roi.hourlyCost.isDefault ? "premissa padrão" : ov.roi.hourlyCost.source}).
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-neutral-500">Itens resolvidos sem pessoa</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">
            {ov.roi.automatedPct === null ? "—" : `${num(ov.roi.automatedPct, 0)}%`}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-sm text-neutral-500">Aprovações pendentes</CardTitle>
          </CardHeader>
          <CardContent className="text-3xl font-bold">
            {ov.pendingApprovals}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Top oportunidades</CardTitle>
            <Button variant="ghost" size="sm" asChild>
              <Link href="/app/opportunities">Ver todas</Link>
            </Button>
          </CardHeader>
          <CardContent>
            {ov.topOpportunities.length === 0 ? (
              <p className="text-sm text-neutral-500">
                Nenhuma oportunidade ainda — rode uma auditoria.
              </p>
            ) : (
              <ul className="divide-y">
                {ov.topOpportunities.map((o) => (
                  <li key={o.id} className="flex items-center justify-between py-2">
                    <span className="text-sm">{o.title}</span>
                    <span className="text-sm font-medium">
                      {brl(Number(o.monthlyValueBrl))}/mês
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {learnings.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>
                O Forward aprendeu {learnings.length} coisa(s) sobre sua operação
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-1 text-sm text-neutral-600">
                {learnings.slice(0, 3).map((l) => (
                  <li key={l.id}>• {l.content}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Pergunte ao seu AI FDE</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-neutral-600">
              Converse com o agente sobre gargalos, ROI e o que automatizar
              primeiro.
            </p>
            <Button variant="outline" asChild>
              <Link href="/app/chat">Abrir chat</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
