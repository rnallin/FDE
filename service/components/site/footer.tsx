import Link from "next/link";
import { Container } from "./ui";
import { Logo } from "./logo";

const GROUPS: Array<[string, Array<[string, string]>]> = [
  ["Produto", [["/plataforma", "Plataforma"], ["/plugin", "Plugin"], ["/demo", "Auditoria de exemplo"], ["/precos", "Preços"]]],
  ["Aprender", [["/research", "Research"], ["/academy", "Academy"], ["/docs", "Docs"]]],
  ["Empresa", [["/seguranca", "Segurança"], ["/agendar", "Agendar diagnóstico"], ["/login", "Entrar"]]],
];

export function SiteFooter() {
  return (
    <footer className="bg-ground">
      <Container className="grid gap-10 py-14 sm:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-3 max-w-[30ch] text-sm leading-relaxed text-ink-soft">
            Agentes FDE que auditam a operação e executam o que você aprova.
          </p>
        </div>
        {GROUPS.map(([title, links]) => (
          <div key={title}>
            <p className="text-sm font-semibold">{title}</p>
            <ul className="mt-3 space-y-2.5">
              {links.map(([href, label]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-ink-soft hover:text-ink hover:underline">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </Container>
    </footer>
  );
}
