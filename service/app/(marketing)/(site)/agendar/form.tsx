"use client";

import { useState } from "react";
import { Container } from "@/components/site/ui";

const FIELD =
  "mt-1.5 w-full rounded-xl border border-ink/20 bg-panel px-3.5 py-3 text-base text-ink placeholder:text-ink-mute focus:border-accent focus:outline-2 focus:outline-accent";

function Field({
  label,
  optional,
  children,
}: {
  label: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block text-[0.9375rem] font-semibold">
      {label}
      {optional && <span className="font-normal text-ink-mute"> (opcional)</span>}
      {children}
    </label>
  );
}

export function AgendarForm({ calUrl }: { calUrl?: string }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const body = JSON.stringify(Object.fromEntries(new FormData(e.currentTarget).entries()));
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      if (res.ok) return setSent(true);
      const j = await res.json().catch(() => ({}));
      setError(
        j.error === "rate_limited"
          ? "Você já enviou vários pedidos. Tente de novo em uma hora."
          : "Não deu para enviar. Confira nome, e-mail e empresa e tente de novo.",
      );
    } catch {
      setError("Sem conexão com o servidor. Verifique a internet e tente de novo.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <Container className="py-20">
        <h1 className="text-4xl font-bold tracking-[-0.025em]">Pedido recebido</h1>
        <p className="mt-4 max-w-[58ch] text-lg leading-relaxed text-ink-soft">
          Um FDE humano vai ler o seu cenário e responder por e-mail com a proposta para o primeiro
          processo.
        </p>
        {calUrl && (
          <a
            href={calUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-8 inline-flex min-h-11 items-center rounded-full bg-accent px-5 font-semibold text-ground hover:bg-accent-deep"
          >
            Escolher horário
          </a>
        )}
      </Container>
    );
  }

  return (
    <Container className="grid gap-12 py-14 sm:py-20 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <h1 className="text-balance text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
          Agende o diagnóstico de um processo
        </h1>
        <p className="mt-5 max-w-[40ch] text-lg leading-relaxed text-ink-soft">
          Gratuito para os primeiros clientes. Em até quatro semanas você recebe:
        </p>
        <ol className="relative mt-8 max-w-[26rem]">
          <li aria-hidden className="absolute bottom-6 left-[0.5625rem] top-6 w-px bg-gradient-to-b from-heat to-agent" />
          {["O mapa do processo como ele é", "O custo de cada gargalo, com faixa", "O destino de cada etapa"].map((t) => (
            <li key={t} className="relative flex items-center gap-5 py-3 text-lg font-semibold">
              <span aria-hidden className="h-[1.1875rem] w-[1.1875rem] shrink-0 rounded-full border-2 border-agent bg-ground" />
              {t}
            </li>
          ))}
        </ol>
      </div>
      <form onSubmit={onSubmit} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Nome">
            <input name="name" required minLength={2} autoComplete="name" className={FIELD} />
          </Field>
          <Field label="E-mail de trabalho">
            <input name="email" required type="email" autoComplete="email" className={FIELD} />
          </Field>
          <Field label="Empresa">
            <input name="company" required minLength={2} autoComplete="organization" className={FIELD} />
          </Field>
          <Field label="Cargo" optional>
            <input name="role" autoComplete="organization-title" className={FIELD} />
          </Field>
          <Field label="Funcionários" optional>
            <select name="companySize" className={FIELD} defaultValue="">
              <option value="">Escolha uma faixa</option>
              {["<50", "50–200", "200–1000", "1000+"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Departamento" optional>
            <input name="department" placeholder="Ex.: financeiro" className={FIELD} />
          </Field>
        </div>
        <Field label="O que mais toma tempo da equipe hoje?" optional>
          <textarea name="mainPain" rows={3} className={FIELD} />
        </Field>
        <Field label="Sistemas em uso" optional>
          <input name="systems" placeholder="Ex.: ERP, CRM, planilhas" className={FIELD} />
        </Field>
        {/* honeypot */}
        <input name="website" type="text" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        {error && (
          <p role="alert" className="font-medium text-heat">
            {error}
          </p>
        )}
        <button
          disabled={loading}
          className="min-h-12 w-full rounded-full bg-accent font-semibold text-ground hover:bg-accent-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-60 sm:w-auto sm:px-8"
        >
          {loading ? "Enviando…" : "Agendar diagnóstico"}
        </button>
        <p className="text-sm text-ink-mute">Usamos estes dados só para responder ao seu pedido.</p>
      </form>
    </Container>
  );
}
