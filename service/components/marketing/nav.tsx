"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X, ChevronDown } from "lucide-react";

const PRODUCT_GROUPS = [
  {
    title: "Enxergar",
    items: ["Mapa da Operação", "Operating Graph"],
  },
  {
    title: "Automatizar",
    items: ["Agentes com governança", "Conectores MCP/API"],
  },
  {
    title: "Provar",
    items: ["Evals", "ROI"],
  },
];

const LINKS = [
  { href: "#como-funciona", label: "Como funciona" },
  { href: "#seguranca", label: "Segurança" },
  { href: "#precos", label: "Preços" },
  { href: "#docs", label: "Docs" },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const [prodOpen, setProdOpen] = useState(false);
  return (
    <>
      <div className="bg-lime-300 py-2 text-center text-xs font-medium text-neutral-900">
        <Link href="/signup">
          Diagnóstico gratuito de 1 processo para os primeiros clientes →
        </Link>
      </div>
      <header className="sticky top-0 z-50 border-b border-white/10 bg-[#0b0f14]/90 backdrop-blur">
        <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <Link href="/" className="text-xl font-bold text-white">
            Forward
          </Link>
          <div className="hidden items-center gap-6 lg:flex">
            <div
              className="relative"
              onMouseEnter={() => setProdOpen(true)}
              onMouseLeave={() => setProdOpen(false)}
            >
              <button className="flex items-center gap-1 text-sm text-neutral-300 hover:text-white">
                Produto <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {prodOpen && (
                <div className="absolute left-0 top-full grid w-[480px] grid-cols-3 gap-4 rounded-2xl border border-white/10 bg-[#11161d] p-5 shadow-2xl">
                  {PRODUCT_GROUPS.map((g) => (
                    <div key={g.title}>
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-lime-300">
                        {g.title}
                      </p>
                      <ul className="space-y-2">
                        {g.items.map((i) => (
                          <li key={i}>
                            <Link
                              href="/signup"
                              className="text-sm text-neutral-300 hover:text-white"
                            >
                              {i}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="text-sm text-neutral-300 hover:text-white"
              >
                {l.label}
              </a>
            ))}
          </div>
          <div className="hidden items-center gap-3 lg:flex">
            <Link
              href="/agendar"
              className="rounded-lg px-4 py-2 text-sm text-neutral-300 hover:text-white"
            >
              Agendar diagnóstico
            </Link>
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm text-neutral-300 hover:text-white"
            >
              Entrar
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-lime-300 px-4 py-2 text-sm font-semibold text-neutral-900 transition hover:bg-lime-200"
            >
              Contratar meu AI FDE
            </Link>
          </div>
          <button
            className="text-white lg:hidden"
            onClick={() => setOpen(!open)}
            aria-label="menu"
          >
            {open ? <X /> : <Menu />}
          </button>
        </nav>
        {open && (
          <div className="border-t border-white/10 bg-[#0b0f14] p-6 lg:hidden">
            {PRODUCT_GROUPS.map((g) => (
              <div key={g.title} className="mb-4">
                <p className="text-xs font-semibold uppercase text-lime-300">
                  {g.title}
                </p>
                {g.items.map((i) => (
                  <p key={i} className="mt-1 text-sm text-neutral-300">
                    {i}
                  </p>
                ))}
              </div>
            ))}
            {LINKS.map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="block py-2 text-sm text-neutral-300"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-4 flex gap-3">
              <Link href="/login" className="text-sm text-neutral-300">
                Entrar
              </Link>
              <Link
                href="/signup"
                className="rounded-lg bg-lime-300 px-4 py-2 text-sm font-semibold text-neutral-900"
              >
                Contratar meu AI FDE
              </Link>
            </div>
          </div>
        )}
      </header>
    </>
  );
}
