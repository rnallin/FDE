import { getActor } from "@/lib/session";
import { listOpportunities } from "@/lib/services/runs";
import { minutesRange } from "@/lib/audit/process";
import { brl, num } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const BUCKET: Record<string, string> = {
  delete: "Eliminar",
  plain_code: "Código",
  agent: "Agente",
  human: "Humano",
};
const STATUS: Record<string, string> = {
  proposed: "Proposta",
  approved: "Aprovada",
  in_eval: "Em eval",
  deployed: "Deployada",
  rejected: "Rejeitada",
};

function CostRange({ value }: { value: number }) {
  const { low, high } = minutesRange(value);
  return (
    <>
      <span className="font-medium">{brl(value)}</span>
      <span className="block text-xs text-neutral-500">
        {brl(low)} a {brl(high)}
      </span>
    </>
  );
}

export default async function OpportunitiesPage() {
  const actor = await getActor();
  const rows = await listOpportunities(actor);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Oportunidades</h1>
        <p className="mt-1 text-sm text-neutral-600">
          Custo endereçável bruto: minutos por item × volume mensal × custo-hora, com faixa de ±20%
          nos tempos (premissa). Não é economia: a economia depende de quanto a automação captura. A
          fonte do custo-hora e as premissas estão no State of Work.
        </p>
      </div>
      <Card>
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full text-sm">
            <thead className="border-b text-left text-xs text-neutral-500">
              <tr>
                {["Título", "Processo", "Bucket", "h/mês", "Custo endereçável/mês", "Esforço", "Risco", "Status"].map((h) => (
                  <th key={h} className="px-4 py-3 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3 font-medium">{o.title}</td>
                  <td className="px-4 py-3 font-mono text-xs">{o.processKey}</td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">{BUCKET[o.bucket ?? ""] ?? o.bucket}</Badge>
                  </td>
                  <td className="px-4 py-3">{num(Number(o.monthlyHoursSaved), 0)}</td>
                  <td className="px-4 py-3">
                    <CostRange value={Number(o.monthlyValueBrl)} />
                  </td>
                  <td className="px-4 py-3">{o.effort}</td>
                  <td className="px-4 py-3">{o.risk}</td>
                  <td className="px-4 py-3">
                    <Badge variant={o.status === "deployed" ? "success" : "outline"}>
                      {STATUS[o.status] ?? o.status}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length === 0 && (
            <p className="p-6 text-sm text-neutral-500">
              Nenhuma oportunidade — rode uma auditoria primeiro.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
