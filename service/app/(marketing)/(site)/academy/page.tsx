import type { Metadata } from "next";
import Link from "next/link";
import { Container, PageHeader } from "@/components/site/ui";
import { Cta } from "@/components/site/cta";
import { LESSONS, getLesson } from "@/lib/content/academy";

export const metadata: Metadata = {
  title: "Academy",
  description:
    "Aulas abertas sobre Forward Deployed Engineering: achar, custear, automatizar e provar resultado.",
};

export default function Academy() {
  return (
    <>
      <PageHeader
        title="Aprenda a trabalhar como um FDE"
        lead="Nove aulas curtas e gratuitas, na ordem em que o trabalho acontece."
      />
      <Container className="py-14 sm:py-20">
        <ol className="relative">
          <li aria-hidden className="absolute bottom-10 left-6 top-10 w-px bg-gradient-to-b from-heat via-agent to-rule" />
          {LESSONS.map((l, i) => (
            <li key={l.slug}>
              <Link
                href={`/academy/${l.slug}`}
                className="group relative grid grid-cols-[3rem_1fr_auto] items-center gap-x-5 rounded-2xl py-4 focus-visible:outline-2 focus-visible:outline-accent sm:gap-x-8 sm:py-5"
              >
                <span className="grid h-12 w-12 place-items-center rounded-full border border-ink-mute bg-ground font-bold tabular-nums transition-colors group-hover:border-agent group-hover:bg-agent group-hover:text-ground">
                  {i + 1}
                </span>
                <span>
                  <span className="block text-xl font-bold tracking-[-0.02em] group-hover:text-accent sm:text-3xl">{l.title}</span>
                  <span className="mt-1 hidden text-ink-soft sm:block">{l.summary}</span>
                </span>
                <span className="text-sm text-ink-mute">{getLesson(l.slug)!.minutes} min</span>
              </Link>
            </li>
          ))}
        </ol>
      </Container>
      <Cta />
    </>
  );
}
