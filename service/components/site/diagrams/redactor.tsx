"use client";

import { useState } from "react";
import { redact } from "@/lib/governance/pii";

const SAMPLE =
  "Oi, sou a Ana da Exemplo Ltda, CNPJ 11.222.333/0001-81. Meu CPF é 529.982.247-25, o e-mail é ana@exemplo.com e o telefone, (11) 99999-0000.";

/** The mask that runs before every model call, running here in the visitor's browser. */
export function Redactor() {
  const [text, setText] = useState(SAMPLE);
  const { text: masked, counts } = redact(text);
  const found = Object.values(counts).reduce((t, n) => t + n, 0);
  return (
    <div>
      <div className="grid gap-4 lg:grid-cols-2">
        <label className="block rounded-2xl border border-rule bg-panel p-6 focus-within:border-ink-mute">
          <span className="font-semibold">O que você escreve</span>
          <textarea
            value={text}
            maxLength={600}
            rows={5}
            spellCheck={false}
            onChange={(e) => setText(e.target.value)}
            className="mt-3 block w-full resize-none bg-transparent text-lg leading-relaxed outline-none"
          />
        </label>
        <div className="rounded-2xl border border-agent/40 bg-[radial-gradient(120%_120%_at_100%_0%,#3b2410,var(--color-panel)_60%)] p-6">
          <p className="font-semibold">O que o modelo de IA recebe</p>
          <p data-testid="masked" className="mt-3 break-words text-lg leading-relaxed">
            {masked.split(/(\[[A-Z_]+_\d+\])/).map((part, i) =>
              i % 2 ? (
                <mark key={i} className="rounded-md bg-agent px-1.5 py-0.5 font-mono text-[0.9375rem] font-medium text-ground">
                  {part.slice(1, -1)}
                </mark>
              ) : (
                part
              ),
            )}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        {found === 1 ? "1 dado mascarado." : `${found} dados mascarados.`} Roda no seu navegador, e nada é enviado. Nomes
        próprios ainda não são mascarados.
      </p>
    </div>
  );
}
