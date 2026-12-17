"use client";

import { useState } from "react";
import { Badge } from "@/components/ui/badge";

type Row = {
  id: string;
  createdAt: string | Date;
  actorType: string;
  actorId: string | null;
  action: string;
  target: string | null;
  details: unknown;
};

const ICONS: Record<string, string> = {
  user: "👤",
  agent: "🤖",
  api_key: "🔑",
  system: "⚙️",
};

export function AuditTable({ rows }: { rows: Row[] }) {
  const [type, setType] = useState("");
  const [prefix, setPrefix] = useState("");
  const prefixes = [...new Set(rows.map((r) => r.action.split(".")[0]))].sort();
  const filtered = rows.filter(
    (r) =>
      (!type || r.actorType === type) &&
      (!prefix || r.action.startsWith(prefix)),
  );
  return (
    <div>
      <div className="flex flex-wrap gap-2 border-b p-3">
        <select
          className="rounded-md border bg-white p-1.5 text-xs"
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">Todos os atores</option>
          {["user", "agent", "api_key", "system"].map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          className="rounded-md border bg-white p-1.5 text-xs"
          value={prefix}
          onChange={(e) => setPrefix(e.target.value)}
        >
          <option value="">Todas as ações</option>
          {prefixes.map((p) => (
            <option key={p} value={p}>
              {p}.*
            </option>
          ))}
        </select>
        <span className="ml-auto text-xs text-neutral-500">
          {filtered.length} registros
        </span>
      </div>
      <table className="w-full text-sm">
        <thead className="border-b text-left text-xs text-neutral-500">
          <tr>
            <th className="px-4 py-3">Quando</th>
            <th className="px-4 py-3">Ator</th>
            <th className="px-4 py-3">Ação</th>
            <th className="px-4 py-3">Alvo</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {filtered.map((r) => (
            <AuditRow key={r.id} r={r} />
          ))}
        </tbody>
      </table>
      {filtered.length === 0 && (
        <p className="p-6 text-sm text-neutral-500">Sem registros.</p>
      )}
    </div>
  );
}

function AuditRow({ r }: { r: Row }) {
  const details = r.details as { rationale?: string } | null;
  const hasDetails = r.details != null && Object.keys(r.details as object).length > 0;
  return (
    <>
      <tr>
        <td className="px-4 py-2 text-xs text-neutral-500">
          {new Date(r.createdAt).toLocaleString("pt-BR")}
        </td>
        <td className="px-4 py-2 font-mono text-xs">
          <span className="mr-1">{ICONS[r.actorType] ?? "•"}</span>
          {r.actorType}:{(r.actorId ?? "").slice(0, 12)}
        </td>
        <td className="px-4 py-2">
          <Badge variant="outline">{r.action}</Badge>
        </td>
        <td className="px-4 py-2 font-mono text-xs">
          {(r.target ?? "").slice(0, 20)}
        </td>
      </tr>
      {hasDetails && (
        <tr className="bg-neutral-50/60">
          <td colSpan={4} className="px-4 py-2">
            <details>
              <summary className="cursor-pointer text-xs text-neutral-600">
                {details?.rationale ?? "ver detalhes"}
              </summary>
              <pre className="mt-1 overflow-x-auto rounded bg-white p-2 text-xs text-neutral-600">
                {JSON.stringify(r.details, null, 2)}
              </pre>
            </details>
          </td>
        </tr>
      )}
    </>
  );
}
