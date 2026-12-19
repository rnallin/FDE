import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";

export function Container({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return <div className={cn("mx-auto w-full max-w-7xl px-5 sm:px-8", className)}>{children}</div>;
}

export function Section({
  id,
  tone = "paper",
  className,
  children,
}: {
  id?: string;
  tone?: "paper" | "mist" | "signal";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        "py-20 sm:py-32",
        tone === "mist" && "bg-mist",
        tone === "signal" && "bg-signal text-[#1d0609]",
        className,
      )}
    >
      <Container>{children}</Container>
    </section>
  );
}

export function H2({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <h2
      className={cn(
        "max-w-3xl text-balance text-[2rem] font-bold leading-[1.06] tracking-[-0.03em] sm:text-5xl",
        className,
      )}
    >
      {children}
    </h2>
  );
}

export function Lead({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <p className={cn("mt-4 max-w-[52ch] text-lg leading-relaxed text-ink-soft", className)}>
      {children}
    </p>
  );
}

export function PageHeader({
  title,
  lead,
  children,
}: {
  title: string;
  lead: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="relative z-10">
      <Container className="pb-6 pt-16 sm:pb-10 sm:pt-24">
        <h1 className="max-w-4xl text-balance text-[2.5rem] font-bold leading-[1.02] tracking-[-0.035em] sm:text-6xl">
          {title}
        </h1>
        <Lead className="mt-5">{lead}</Lead>
        {children && <div className="mt-8">{children}</div>}
      </Container>
    </header>
  );
}

const LINK_STYLES = {
  primary: "bg-accent text-ground hover:bg-accent-deep",
  outline: "border border-ink/25 text-ink hover:border-ink",
  dark: "bg-[#1d0609] text-ink hover:bg-black focus-visible:outline-[#1d0609]",
  line: "border border-[#1d0609]/40 text-[#1d0609] hover:border-[#1d0609] focus-visible:outline-[#1d0609]",
} as const;

export function ButtonLink({
  href,
  variant = "primary",
  children,
}: {
  href: string;
  variant?: keyof typeof LINK_STYLES;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-full px-6 text-[0.9375rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        LINK_STYLES[variant],
      )}
    >
      {children}
    </Link>
  );
}

export function TextLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="font-semibold text-accent underline decoration-accent/35 underline-offset-4 hover:decoration-accent"
    >
      {children}
    </Link>
  );
}

export type Bucket = "delete" | "plain_code" | "agent" | "human";

export const BUCKETS: Record<Bucket, { label: string; when: string }> = {
  delete: { label: "eliminar", when: "A etapa não deveria existir." },
  plain_code: { label: "código", when: "A regra é fixa: se X, então Y." },
  agent: { label: "agente", when: "Pede julgamento, e há histórico para aprender." },
  human: { label: "humano", when: "Aprovação, negociação, assinatura ou pagamento." },
};

/** Shape plus label, so the bucket never depends on color alone. */
export function BucketTag({ bucket, className }: { bucket: Bucket; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 whitespace-nowrap text-sm", className)}>
      <svg viewBox="0 0 14 14" className="h-3.5 w-3.5 shrink-0" aria-hidden>
        {bucket === "delete" && (
          <path d="M3 3l8 8M11 3l-8 8" stroke="var(--color-ink-mute)" strokeWidth="2" strokeLinecap="round" />
        )}
        {bucket === "plain_code" && (
          <rect x="2" y="2" width="10" height="10" fill="none" stroke="var(--color-plain)" strokeWidth="2" />
        )}
        {bucket === "agent" && <circle cx="7" cy="7" r="6" fill="var(--color-accent)" />}
        {bucket === "human" && (
          <circle cx="7" cy="7" r="5" fill="none" stroke="var(--color-human)" strokeWidth="2" />
        )}
      </svg>
      {BUCKETS[bucket].label}
    </span>
  );
}

export function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <figure className="overflow-hidden rounded-lg bg-code text-[#f0ddd0]">
      <figcaption className="flex items-center justify-between border-b border-white/10 py-1.5 pl-4 pr-2 text-xs text-ink-mute">
        <span>{label}</span>
        <CopyButton text={code} />
      </figcaption>
      <pre
        tabIndex={0}
        aria-label={label}
        className="overflow-x-auto p-4 font-mono text-[0.8125rem] leading-relaxed"
      >
        <code>{code}</code>
      </pre>
    </figure>
  );
}

/** Tables keep their own scroll on small screens; the page never scrolls sideways. */
export function TableScroll({ children }: { children: React.ReactNode }) {
  return <div className="-mx-5 overflow-x-auto px-5 sm:mx-0 sm:px-0">{children}</div>;
}

/** One line on the page; the detail opens on demand. */
export function Disclosure({ title, children }: { title: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="group border-b border-rule">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-3 font-semibold hover:text-accent focus-visible:outline-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
        {title}
        <svg viewBox="0 0 12 12" className="h-3 w-3 shrink-0 text-ink-mute transition-transform group-open:rotate-45" aria-hidden>
          <path d="M6 1v10M1 6h10" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      </summary>
      <div className="pb-5 pr-8 leading-relaxed text-ink-soft">{children}</div>
    </details>
  );
}
