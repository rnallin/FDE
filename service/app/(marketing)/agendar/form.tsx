"use client";

import { useState } from "react";
import Link from "next/link";

export function AgendarForm({ calUrl }: { calUrl?: string }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(fd.entries())),
    });
    setLoading(false);
    if (res.ok) return setSent(true);
    const j = await res.json().catch(() => ({}));
    setError(
      j.error === "rate_limited"
        ? "Muitas tentativas — tente novamente em uma hora."
        : "Verifique os campos e tente novamente.",
    );
  }

  const input =
    "w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-neutral-500 focus:border-lime-400 focus:outline-none";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#070b14] p-6 text-neutral-200">
      <div className="w-full max-w-md">
        {sent ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
            <h1 className="text-2xl font-bold text-white">Recebido!</h1>
            <p className="mt-3 text-sm text-neutral-400">
              Um FDE humano vai analisar seu cenário e retornar com a proposta de
              diagnóstico gratuito de 1 processo.
            </p>
            {calUrl && (
              <a
                href={calUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-6 inline-block rounded-lg bg-lime-400 px-6 py-3 font-semibold text-neutral-950"
              >
                Escolher horário
              </a>
            )}
            <Link href="/" className="mt-4 block text-sm text-neutral-500 hover:text-neutral-300">
              ← Voltar
            </Link>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            className="space-y-4 rounded-2xl border border-white/10 bg-white/[0.03] p-8"
          >
            <h1 className="text-2xl font-bold text-white">Agendar diagnóstico</h1>
            <p className="text-sm text-neutral-400">
              Diagnóstico gratuito de 1 processo, em 4 semanas.
            </p>
            <input name="name" required placeholder="Seu nome" className={input} />
            <input name="email" required type="email" placeholder="E-mail corporativo" className={input} />
            <input name="company" required placeholder="Empresa" className={input} />
            <input name="role" placeholder="Cargo" className={input} />
            <select name="companySize" className={input} defaultValue="">
              <option value="" disabled>Nº de funcionários</option>
              {["<50", "50–200", "200–1000", "1000+"].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <input name="department" placeholder="Departamento foco (ex.: Suporte)" className={input} />
            <textarea name="mainPain" placeholder="Qual a maior dor operacional hoje?" className={input} rows={3} />
            <input name="systems" placeholder="Sistemas usados (ERP, CRM…)" className={input} />
            {/* honeypot */}
            <input name="website" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              disabled={loading}
              className="w-full rounded-lg bg-lime-400 py-3 font-semibold text-neutral-950 transition hover:bg-lime-300 disabled:opacity-50"
            >
              {loading ? "Enviando…" : "Agendar diagnóstico"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
