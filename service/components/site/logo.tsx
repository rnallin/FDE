import { cn } from "@/lib/utils";

/** Ledger lines that step forward. */
export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-xl font-bold tracking-[-0.02em]", className)}>
      <svg viewBox="0 0 22 20" className="h-5 w-[22px]" aria-hidden>
        <path d="M1 3h12M5 10h12M9 17h12" stroke="var(--color-accent)" strokeWidth="3.5" strokeLinecap="square" />
      </svg>
      Forward
    </span>
  );
}
