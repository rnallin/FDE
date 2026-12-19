import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/site/ui";
import { Md } from "@/components/site/markdown";
import { LESSONS, getLesson } from "@/lib/content/academy";

export const dynamicParams = false;
export const generateStaticParams = () => LESSONS.map(({ slug }) => ({ slug }));

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lesson = getLesson((await params).slug);
  return lesson ? { title: `${lesson.title} | Academy`, description: lesson.summary } : {};
}

export default async function LessonPage({ params }: Props) {
  const { slug } = await params;
  const lesson = getLesson(slug);
  if (!lesson) notFound();
  const i = LESSONS.findIndex((l) => l.slug === slug);
  const prev = LESSONS[i - 1];
  const next = LESSONS[i + 1];
  return (
    <Container className="grid gap-12 py-12 sm:py-16 lg:grid-cols-[15rem_1fr]">
      <nav aria-label="Aulas" className="hidden lg:sticky lg:top-24 lg:block lg:self-start">
        <Link href="/academy" className="text-sm font-semibold text-accent hover:underline">
          Academy
        </Link>
        <ol className="mt-4 space-y-2.5">
          {LESSONS.map((l) => (
            <li key={l.slug}>
              <Link
                href={`/academy/${l.slug}`}
                aria-current={l.slug === slug ? "page" : undefined}
                className="block text-[0.9375rem] leading-snug text-ink-soft hover:text-ink aria-[current=page]:font-semibold aria-[current=page]:text-ink"
              >
                {l.title}
              </Link>
            </li>
          ))}
        </ol>
      </nav>
      <article className="min-w-0 max-w-[44rem]">
        <p className="text-sm text-ink-mute">
          <Link href="/academy" className="font-semibold text-accent hover:underline lg:hidden">
            Academy
          </Link>
          <span className="lg:hidden">, </span>
          <span>
            aula {i + 1} de {LESSONS.length}, {lesson.minutes} min de leitura
          </span>
        </p>
        <h1 className="mt-3 text-balance text-4xl font-bold leading-[1.04] tracking-[-0.035em] sm:text-5xl">
          {lesson.title}
        </h1>
        <p className="mt-4 text-xl leading-relaxed text-ink-soft">{lesson.summary}</p>
        <div className="prose-fde mt-10">
          <Md>{lesson.body}</Md>
        </div>
        <nav aria-label="Próximas aulas" className="mt-16 grid gap-4 border-t-[1.5px] border-ink pt-6 sm:grid-cols-2">
          <div>
            {prev && (
              <Link href={`/academy/${prev.slug}`} className="group block">
                <span className="text-sm text-ink-mute">Anterior</span>
                <span className="block font-semibold group-hover:text-accent group-hover:underline">{prev.title}</span>
              </Link>
            )}
          </div>
          <div className="sm:text-right">
            {next ? (
              <Link href={`/academy/${next.slug}`} className="group block">
                <span className="text-sm text-ink-mute">Próxima</span>
                <span className="block font-semibold group-hover:text-accent group-hover:underline">{next.title}</span>
              </Link>
            ) : (
              <Link href="/agendar" className="group block">
                <span className="text-sm text-ink-mute">Colocar em prática</span>
                <span className="block font-semibold group-hover:text-accent group-hover:underline">
                  Agendar um diagnóstico
                </span>
              </Link>
            )}
          </div>
        </nav>
      </article>
    </Container>
  );
}
