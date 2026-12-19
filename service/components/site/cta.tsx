import { ButtonLink, H2, Section } from "./ui";

export function Cta() {
  return (
    <Section tone="signal" className="relative overflow-hidden">
      {/* The ring of the operation, cropped: the same drawing as the home page. */}
      <svg viewBox="0 0 400 400" aria-hidden className="pointer-events-none absolute -right-24 -top-28 hidden h-[34rem] lg:block">
        <g fill="none" stroke="#1d0609">
          <circle cx="200" cy="200" r="150" strokeWidth="1.5" opacity="0.35" />
          <circle cx="200" cy="200" r="190" strokeWidth="1" strokeDasharray="2 6" opacity="0.4" />
          <circle cx="200" cy="200" r="150" strokeWidth="5" pathLength="1200" className="flow flow-slow" />
          <circle cx="200" cy="200" r="62" strokeWidth="1.5" />
        </g>
      </svg>
      <div className="relative">
        <H2>Comece por um processo só</H2>
        <p className="mt-4 max-w-[44ch] text-lg leading-relaxed text-[#1d0609]/80">
          O primeiro diagnóstico é gratuito para os primeiros clientes.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/agendar" variant="dark">
            Agendar diagnóstico
          </ButtonLink>
          <ButtonLink href="/demo" variant="line">
            Ver auditoria de exemplo
          </ButtonLink>
        </div>
      </div>
    </Section>
  );
}
