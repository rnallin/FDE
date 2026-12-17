import { getActor } from "@/lib/session";
import { listEvalResults } from "@/lib/services/runs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function EvalsPage() {
  const actor = await getActor();
  const rows = await listEvalResults(actor);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Evals</h1>
      {rows.length === 0 && (
        <p className="text-sm text-neutral-500">
          Nenhum eval ainda — ele roda antes de cada deploy.
        </p>
      )}
      {rows.map((r) => {
        const failures = (r.failures as { items?: Array<{ field: string; expected: unknown; actual: unknown }> })?.items ?? [];
        return (
          <Card key={r.id}>
            <CardHeader className="flex-row items-center gap-4">
              <CardTitle>Eval {r.id.slice(0, 8)}</CardTitle>
              <Badge variant={Number(r.passRate) >= 0.9 ? "success" : "destructive"}>
                pass rate {(Number(r.passRate) * 100).toFixed(0)}%
              </Badge>
              <Badge variant="secondary">
                pass@{r.k} {(Number(r.passAtK) * 100).toFixed(0)}%
              </Badge>
              <span className="text-xs text-neutral-400">
                {r.createdAt.toLocaleString("pt-BR")}
              </span>
            </CardHeader>
            {failures.length > 0 && (
              <CardContent>
                <table className="w-full text-xs">
                  <thead className="border-b text-left text-neutral-500">
                    <tr>
                      <th className="py-2 pr-4">Campo</th>
                      <th className="py-2 pr-4">Esperado</th>
                      <th className="py-2">Obtido</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {failures.map((f, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-4 font-mono">{f.field}</td>
                        <td className="py-2 pr-4">{JSON.stringify(f.expected)}</td>
                        <td className="py-2">{JSON.stringify(f.actual)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            )}
          </Card>
        );
      })}
    </div>
  );
}
