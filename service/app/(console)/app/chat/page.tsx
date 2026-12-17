"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { askFdeAction } from "../actions";

interface Msg {
  role: "user" | "fde";
  text: string;
  highlights?: string[];
  actions?: Array<{ label: string; href: string }>;
}

const SUGGESTIONS = [
  "Onde estão meus gargalos?",
  "Qual o ROI até agora?",
  "O que devo automatizar primeiro?",
];

export default function ChatPage() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  async function ask(question: string) {
    if (!question.trim()) return;
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setInput("");
    setLoading(true);
    try {
      const res = await askFdeAction(question);
      setMsgs((m) => [
        ...m,
        {
          role: "fde",
          text: res.answer,
          highlights: res.highlights,
          actions: res.suggestedActions,
        },
      ]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "fde", text: `Erro: ${String(e)}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-4rem)] max-w-3xl flex-col">
      <h1 className="mb-4 text-2xl font-bold">Seu AI FDE</h1>
      <div className="flex-1 space-y-4 overflow-y-auto rounded-xl border bg-white p-6">
        {msgs.length === 0 && (
          <p className="text-sm text-neutral-500">
            Pergunte sobre gargalos, oportunidades, ROI ou o que automatizar
            primeiro.
          </p>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === "user" ? "text-right" : ""}>
            <div
              className={
                m.role === "user"
                  ? "inline-block rounded-2xl bg-neutral-900 px-4 py-2 text-sm text-white"
                  : "inline-block max-w-[85%] rounded-2xl bg-neutral-100 px-4 py-3 text-sm"
              }
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
              {m.highlights && m.highlights.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {m.highlights.map((h) => (
                    <Badge key={h} variant="secondary">
                      {h}
                    </Badge>
                  ))}
                </div>
              )}
              {m.actions && m.actions.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.actions.map((a) => (
                    <Button key={a.href} size="sm" variant="outline" asChild>
                      <a href={a.href}>{a.label}</a>
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && <p className="text-sm text-neutral-400">Pensando…</p>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="rounded-full border px-3 py-1 text-xs text-neutral-600 hover:bg-neutral-100"
          >
            {s}
          </button>
        ))}
      </div>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <Input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pergunte ao seu AI FDE…"
        />
        <Button disabled={loading || !input.trim()}>Enviar</Button>
      </form>
    </div>
  );
}
