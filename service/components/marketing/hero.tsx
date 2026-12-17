"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const LINES = [
  "Mapeia sua operação em dias",
  "Automatiza com aprovação humana",
  "Prova o ROI em reais",
];

export function Hero() {
  const [idx, setIdx] = useState(0);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => {
      setVisible(false);
      setTimeout(() => {
        setIdx((i) => (i + 1) % LINES.length);
        setVisible(true);
      }, 250);
    }, 2500);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(60% 50% at 50% 0%, rgba(163,230,53,0.12), transparent 70%)",
        }}
      />
      <div className="mx-auto grid max-w-7xl items-center gap-12 px-6 py-24 lg:grid-cols-2">
        <div>
          <h1 className="text-5xl font-bold leading-[1.05] tracking-tight text-white lg:text-6xl">
            Seu Forward Deployed Engineer de IA
          </h1>
          <p
            className="mt-6 h-8 text-xl text-lime-300 transition-opacity duration-300"
            style={{ opacity: visible ? 1 : 0 }}
          >
            {LINES[idx]}.
          </p>
          <p className="mt-4 max-w-lg text-neutral-400">
            Conecta nos sistemas da sua empresa via MCP ou API, mapeia a
            operação real, propõe automações com governança e prova o retorno.
          </p>
          <div className="mt-8 flex gap-3">
            <Link
              href="/signup"
              className="rounded-lg bg-lime-300 px-6 py-3 font-semibold text-neutral-900 transition hover:bg-lime-200"
            >
              Começar agora
            </Link>
            <Link
              href="/demo"
              className="rounded-lg border border-white/20 px-6 py-3 font-semibold text-white transition hover:border-white/40"
            >
              Ver demo
            </Link>
            <Link
              href="/login"
              className="px-2 py-3 text-sm text-neutral-400 transition hover:text-white"
            >
              Entrar →
            </Link>
          </div>
        </div>
        <div className="relative">
          <div className="rounded-2xl border border-white/10 bg-[#11161d]/90 p-5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)]">
            <div className="mb-4 flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-amber-400/60" />
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/60" />
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                ["Horas/mês", "412h"],
                ["R$/mês", "R$ 35.0k"],
                ["Automatizado", "98%"],
              ].map(([l, v]) => (
                <div
                  key={l}
                  className="rounded-xl border border-white/10 bg-white/5 p-3"
                >
                  <p className="text-[10px] uppercase text-neutral-500">{l}</p>
                  <p className="text-lg font-bold text-white">{v}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="mb-3 text-[10px] uppercase text-neutral-500">
                Operating Graph
              </p>
              <svg viewBox="0 0 320 110" className="w-full">
                <g stroke="#334155" strokeWidth="1">
                  <line x1="60" y1="25" x2="140" y2="25" />
                  <line x1="220" y1="25" x2="300" y2="25" />
                  <line x1="140" y1="60" x2="60" y2="90" />
                  <line x1="220" y1="60" x2="140" y2="90" />
                  <path d="M 300 60 C 300 90 80 90 60 60" stroke="#ef4444" strokeDasharray="4" fill="none" />
                </g>
                {[
                  [10, 15, "#a3e635", "ERP"],
                  [140, 15, "#38bdf8", "CRM"],
                  [230, 15, "#38bdf8", "Helpdesk"],
                  [60, 50, "#64748b", "etapa"],
                  [140, 50, "#a3e635", "agente"],
                  [220, 50, "#64748b", "etapa"],
                  [140, 82, "#f59e0b", "dados"],
                ].map(([x, y, c, t]) => (
                  <g key={String(t) + String(x)}>
                    <rect x={Number(x)} y={Number(y)} width="70" height="18" rx="5" fill="#0b0f14" stroke={String(c)} />
                    <text x={Number(x) + 35} y={Number(y) + 13} textAnchor="middle" fill="#cbd5e1" fontSize="9">
                      {String(t)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl border border-lime-300/30 bg-lime-300/10 p-3">
              <p className="text-xs text-lime-200">
                Deploy do agente aguardando sua aprovação
              </p>
              <span className="rounded bg-lime-300 px-2 py-1 text-[10px] font-bold text-neutral-900">
                APROVAR
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
