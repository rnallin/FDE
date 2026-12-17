import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import { GraphView } from "@/app/(console)/app/graph/graph-view";

type Demo = {
  runStatus: string;
  briefing: { companyName: string; industry: string; headcount: number };
  discovery: { summary: string; keySystems: string[] } | null;
  graph: { nodes: unknown[]; edges: unknown[] };
  opportunities: Array<{
    id: string;
    title: string;
    bucket: string | null;
    monthlyValueBrl: string | null;
    monthlyHoursSaved: string | null;
    effort: string | null;
    risk: string | null;
  }>;
  evalResult: { passRate: string; passAtK: string; k: number } | null;
  roi: {
    hoursSaved: number;
    valueBrl: number;
    itemsProcessed: number;
    llmCostUsd: number;
  } | null;
  steps: Array<{ node: string; status: string; summary: string | null; ms: number | null }>;
  learnings: Array<{ kind: string; content: string }>;
};

function load(): Demo {
  return JSON.parse(
    fs.readFileSync(path.join(process.cwd(), "public/demo-audit.json"), "utf8"),
  );
}

export default function DemoPage() {
  const d = load();
  return (
    <main className="min-h-screen bg-[#070b14] text-neutral-200">
      <div className="mx-auto max-w-6xl px-6 py-16">
        <p className="text-sm font-medium text-lime-400">Auditoria de exemplo</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-white">
          {d.briefing.companyName}
        </h1>
        <p className="mt-2 text-neutral-400">
          Resultado real de um ciclo completo do loop (conector demo + modelo
          mock) — {d.briefing.industry}, {d.briefing.headcount} funcionários.
        </p>

        <div className="mt-10 grid gap-4 sm:grid-cols-4">
          {[
            ["Horas economizadas", `${(d.roi?.hoursSaved ?? 0).toFixed(1)}h`],
            ["Valor estimado", `R$ ${(d.roi?.valueBrl ?? 0).toFixed(0)}`],
            ["Itens automatizados", String(d.roi?.itemsProcessed ?? 0)],
            ["Eval pass@k", d.evalResult ? Number(d.evalResult.passAtK).toFixed(2) : "—"],
          ].map(([label, v]) => (
            <div key={label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="text-xs text-neutral-400">{label}</div>
              <div className="mt-1 text-2xl font-bold text-white">{v}</div>
            </div>
          ))}
        </div>

        {d.discovery && (
          <p className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-neutral-300">
            {d.discovery.summary}
          </p>
        )}

        <h2 className="mt-12 text-xl font-semibold text-white">Operating Graph</h2>
        <div className="mt-4 h-[420px] overflow-hidden rounded-2xl border border-white/10 bg-white">
          <GraphView
            nodes={d.graph.nodes as never}
            edges={d.graph.edges as never}
          />
        </div>

        <h2 className="mt-12 text-xl font-semibold text-white">
          Oportunidades ranqueadas
        </h2>
        <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10">
          <table className="w-full text-sm">
            <thead className="border-b border-white/10 text-left text-xs text-neutral-400">
              <tr>
                {["Oportunidade", "Bucket", "h/mês", "R$/mês", "Esforço", "Risco"].map(
                  (h) => (
                    <th key={h} className="px-4 py-3">{h}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {d.opportunities.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-2">{o.title}</td>
                  <td className="px-4 py-2 text-neutral-400">{o.bucket}</td>
                  <td className="px-4 py-2">{Number(o.monthlyHoursSaved ?? 0).toFixed(1)}</td>
                  <td className="px-4 py-2 text-lime-400">
                    R$ {Number(o.monthlyValueBrl ?? 0).toFixed(0)}
                  </td>
                  <td className="px-4 py-2 text-neutral-400">{o.effort}</td>
                  <td className="px-4 py-2 text-neutral-400">{o.risk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h2 className="mt-12 text-xl font-semibold text-white">
          Timeline do run (o que o agente pensou)
        </h2>
        <ol className="mt-4 space-y-2">
          {d.steps.map((s, i) => (
            <li
              key={i}
              className="rounded-xl border border-white/10 bg-white/[0.03] p-4"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm text-lime-400">{s.node}</span>
                {s.ms != null && (
                  <span className="text-xs text-neutral-500">
                    {(s.ms / 1000).toFixed(1)}s
                  </span>
                )}
              </div>
              {s.summary && (
                <p className="mt-1 text-sm text-neutral-300">{s.summary}</p>
              )}
            </li>
          ))}
        </ol>

        {d.learnings.length > 0 && (
          <>
            <h2 className="mt-12 text-xl font-semibold text-white">Aprendizados</h2>
            <ul className="mt-3 space-y-1 text-sm text-neutral-400">
              {d.learnings.map((l, i) => (
                <li key={i}>• {l.content}</li>
              ))}
            </ul>
          </>
        )}

        <div className="mt-16 rounded-2xl border border-lime-400/30 bg-lime-400/5 p-8 text-center">
          <h2 className="text-2xl font-bold text-white">
            Quero isso na minha empresa
          </h2>
          <Link
            href="/agendar"
            className="mt-4 inline-block rounded-lg bg-lime-400 px-6 py-3 font-semibold text-neutral-950 transition hover:bg-lime-300"
          >
            Agendar diagnóstico
          </Link>
        </div>
      </div>
    </main>
  );
}
