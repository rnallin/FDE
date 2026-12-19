import { readFileSync } from "node:fs";
import path from "node:path";

/**
 * Academy lessons: Portuguese adaptations of `playbook/`, without the
 * gamification (XP, badges, quests). `chapters` says where each one comes from.
 */
export interface Lesson {
  slug: string;
  title: string;
  summary: string;
  chapters: string[];
}

export const LESSONS: Lesson[] = [
  {
    slug: "o-que-e-um-fde",
    title: "O que é um FDE",
    summary: "O engenheiro que entra na operação do cliente e fica até o problema sumir.",
    chapters: ["00"],
  },
  {
    slug: "achar-o-que-automatizar",
    title: "Achar o que vale automatizar",
    summary: "Como mapear o processo real e dar um destino a cada etapa.",
    chapters: ["01"],
  },
  {
    slug: "onde-agentes-funcionam",
    title: "Onde agentes funcionam",
    summary: "Escopo, autonomia e aprovação, conforme o estrago possível.",
    chapters: ["02"],
  },
  {
    slug: "escolher-o-modelo",
    title: "Escolher o modelo",
    summary: "A ferramenta menos inteligente que resolve, tarefa por tarefa.",
    chapters: ["03", "04"],
  },
  {
    slug: "do-piloto-a-producao",
    title: "Do piloto à produção",
    summary: "Medir antes, provar que funciona e não confundir custo com economia.",
    chapters: ["05"],
  },
  {
    slug: "casos-de-negocio",
    title: "Casos de negócio",
    summary: "Contas a pagar, escritório contábil, cotação e sinistros.",
    chapters: ["06"],
  },
  {
    slug: "avaliacoes",
    title: "Avaliar antes de confiar",
    summary: "Como saber se um agente acerta o bastante para o seu negócio.",
    chapters: ["10"],
  },
  {
    slug: "empresa-grande",
    title: "Levar para uma empresa grande",
    summary: "As cinco camadas que travam ou destravam o contrato.",
    chapters: ["11"],
  },
  {
    slug: "carreira-fde",
    title: "Trabalhar como FDE",
    summary: "O que os anúncios de vaga pedem e como provar sem ter o cargo.",
    chapters: ["09"],
  },
];

export function getLesson(slug: string): (Lesson & { body: string; minutes: number }) | undefined {
  const lesson = LESSONS.find((l) => l.slug === slug);
  if (!lesson) return undefined;
  const body = readFileSync(path.join(process.cwd(), "content/academy", `${slug}.md`), "utf8");
  // ~200 words per minute, rounded up
  const minutes = Math.ceil(body.split(/\s+/).length / 200);
  return { ...lesson, body, minutes };
}
