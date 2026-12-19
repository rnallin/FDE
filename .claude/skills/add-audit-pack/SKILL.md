---
name: add-audit-pack
description: Como criar ou estender um audit pack no Forward, isto é, o pacote de auditoria de um departamento ou vertical (Contábil/BPO, Vendas, Suporte, Compras…) com indicadores, perguntas, automações, evals e a skill de produto correspondente. Use sempre que a tarefa for "auditar uma área nova", "adicionar um vertical", criar uma automação nova no harness, mapear processo para automação em `prioritize.ts`, ou ligar indicadores de mercado (benchmarks do State of Work) a um departamento.
---

# Adicionar um audit pack

Um audit pack é o que faz o Forward saber auditar uma área. Ele junta cinco peças, e cada uma vive num lugar:

| Peça | Onde | Por quê |
|---|---|---|
| Catálogo do pack (departamento, capacidades, sistemas, automações, status) | `AGENT_PACKS` em `service/lib/packs.ts` | Alimenta o site e o console |
| Audit pack (vertical, processos, automações, indicadores com fórmula, unidade, campos de origem e direção) | `AUDIT_PACKS` em `service/lib/packs.ts` | O nó `diagnose` calcula e compara com benchmarks |
| Medida dos indicadores nos dados do cliente | `PACK_MEASURES` em `service/lib/audit/measure.ts` | Números saem de código (regra 6), não do modelo |
| Automações (`run`, `evalMatch`, `hasLabels`) | `service/lib/automations/` + registro em `index.ts` | O que o agente executa depois da aprovação |
| Mapeamento processo → automação | `AUTOMATION_BY_PROCESS` em `service/lib/harness/nodes/prioritize.ts` | Liga a oportunidade encontrada à automação |
| Método para o agente (skill de produto) | `plugin/skills/<pack>/SKILL.md` (+ `references/`, `scripts/`) | O mesmo método no plugin e no console |

## Passo a passo

1. **Defina os indicadores primeiro.** Para cada um, registre:
   - nome;
   - fórmula;
   - unidade;
   - colunas de origem;
   - sinal de gargalo;
   - tipo de custo (`labor | rework | working_capital | errors | lost_revenue | fixed`, ver `plugin/skills/bottleneck-costing`).

   Se houver benchmark público, use no pack o mesmo `id` do `indicatorId` do relatório em `research/out/*.json` e o mesmo `vertical`; o `diagnose` busca o benchmark por esse par (`findBenchmark`). Marque `higherIsBetter` para o quartil sair na direção certa.
2. **Escreva a automação** em `service/lib/automations/<nome>.ts`. O modelo é `ticketTriage.ts`:
   - função pura determinística quando der (bucket `plain_code`);
   - o model port só para julgamento (bucket `agent`), com saída validada por zod;
   - `evalMatch(expected, actual)` define o que conta como acerto.
3. **Registre** a automação em `service/lib/automations/index.ts` e mapeie o `processKey` em `prioritize.ts`. Se o pack mede indicadores nos dados do cliente, escreva a medida em `service/lib/audit/measure.ts` (reaproveite `automation.labels.toCases` e `run`).
4. **Evals:**
   - dados rotulados em `shared/cases/` (sintéticos, sem PII), com pelo menos ~50 casos, incluindo os feios;
   - `hasLabels: true` com `labels` (`matches(columns)`, `toCases(rows)`) faz o harness gerar o eval set e aplicar o gate de pass rate (`service/lib/evals/harness.ts`); `handledWithoutHuman(output)` alimenta o `observe`.
5. **Governança:** declare quais tools são `write` e crie políticas padrão (por exemplo, `require_approval` acima de R$ X) em `service/lib/governance/policy.ts`. Nada escreve sem aprovação.
6. **Skill de produto:** crie `plugin/skills/<pack>/SKILL.md` com o método da área. Siga o padrão de `accounting-close-audit` e `sales-call-audit`:
   - descrição "insistente" com os gatilhos;
   - privacidade;
   - números por script;
   - soluções com bucket e guardas.

   Revise com a skill `skill-creator`.
7. **Atualize o catálogo** em `packs.ts` (status `Disponível` só com automação e eval prontos) e a página do site, se aplicável.
8. **Testes:**
   - unitários da automação;
   - harness ponta a ponta com o conector demo (`service/tests/harness.test.ts`), incluindo os indicadores no State of Work;
   - consistência do registro (`service/tests/apTriage.test.ts` → "audit pack registry");
   - eval com o pass rate esperado.

## Pronto quando

- `npm run typecheck && npm run lint && npm test` passam.
- O pass rate do eval está acima do gate.
- Os valores em R$ do pack passaram pelo subagente `roi-reviewer`.
- A skill de produto foi validada com `claude plugin validate ./plugin --strict`.
