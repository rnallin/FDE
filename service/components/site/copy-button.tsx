"use client";

import { useState } from "react";

export function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  return (
    <button
      type="button"
      className="min-h-8 rounded px-2.5 text-xs font-medium text-ink-soft hover:text-ink focus-visible:outline-2 focus-visible:outline-signal"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("ok");
        } catch {
          setState("fail");
        }
        setTimeout(() => setState("idle"), 2000);
      }}
    >
      <span aria-live="polite">
        {state === "ok" ? "Copiado" : state === "fail" ? "Copie manualmente" : "Copiar"}
      </span>
    </button>
  );
}
