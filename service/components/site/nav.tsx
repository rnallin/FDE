"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";

const LINKS = [
  ["/plataforma", "Plataforma"],
  ["/plugin", "Plugin"],
  ["/research", "Research"],
  ["/academy", "Academy"],
  ["/seguranca", "Segurança"],
  ["/precos", "Preços"],
  ["/docs", "Docs"],
] as const;

export function SiteNav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  return (
    <header className="sticky top-0 z-50 border-b border-rule/60 bg-ground/85 backdrop-blur-md">
      <nav
        aria-label="Principal"
        className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-6 px-5 sm:px-8"
      >
        <Link href="/" aria-label="Forward, página inicial">
          <Logo />
        </Link>
        <ul className="hidden items-center gap-5 lg:flex">
          {LINKS.map(([href, label]) => (
            <li key={href}>
              <Link
                href={href}
                aria-current={active(href) ? "page" : undefined}
                className={cn(
                  "border-b-2 border-transparent py-1 text-[0.9375rem] text-ink-soft hover:text-ink",
                  active(href) && "border-accent text-ink",
                )}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
        <div className="hidden items-center gap-4 lg:flex">
          <Link href="/login" className="text-[0.9375rem] text-ink-soft hover:text-ink">
            Entrar
          </Link>
          <Link
            href="/agendar"
            className="rounded-full bg-accent px-5 py-2 text-[0.9375rem] font-semibold text-ground hover:bg-accent-deep"
          >
            Agendar diagnóstico
          </Link>
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="menu-mobile"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          onClick={() => setOpen(!open)}
          className="-mr-2 grid h-11 w-11 place-items-center lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </nav>
      {open && (
        <div
          id="menu-mobile"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-rule bg-ground px-5 pb-6 pt-2 lg:hidden"
        >
          <ul>
            {[...LINKS, ["/login", "Entrar"] as const].map(([href, label]) => (
              <li key={href} className="border-b border-rule">
                <Link
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  className="block py-3.5 text-lg aria-[current=page]:font-semibold aria-[current=page]:text-accent"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            href="/agendar"
            className="mt-5 flex min-h-12 items-center justify-center rounded-full bg-accent font-semibold text-ground"
          >
            Agendar diagnóstico
          </Link>
        </div>
      )}
    </header>
  );
}
