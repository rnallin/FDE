---
name: state-of-work-report
description: Escreve o relatório "State of Work", o entregável de uma auditoria FDE. Ele cobre como a operação funciona de verdade, os indicadores de baseline, os 3 principais gargalos com custo em R$, a solução proposta pelos 4 buckets (eliminar, código, agente, humano), ROI, plano de evals e governança. Use sempre que alguém pedir um relatório de auditoria, diagnóstico de processos, relatório executivo para CFO ou diretoria, um one-pager de oportunidades de IA, um resumo para o board, ou quiser transformar achados, números e entrevistas de uma auditoria num documento para apresentar ou enviar, mesmo que não use o nome "State of Work".
---

# Relatório State of Work

O relatório é o produto. É ele que o CFO lê, que o time de operações contesta e que vira o contrato do piloto. Ele precisa ser:

- **curto no topo:** o sumário se lê em 30 segundos;
- **auditável no fundo:** todo número tem origem;
- **honesto sobre a incerteza:** faixas, premissas e limitações.

## Estrutura

Use o modelo em `assets/template.md`. Copie-o e preencha. As seções e o porquê de cada uma:

1. **Sumário executivo** (máximo de 3 frases): o que o processo faz, quanto custa hoje e o que a primeira automação compra. É o único parágrafo que todos leem.
2. **Escopo e fontes:** áreas, período, sistemas e arquivos analisados, entrevistas feitas (por papel). Dá ao leitor o tamanho da evidência.
3. **Processo declarado × processo real:** quantas etapas a gerência descreve e quantas existem. Esse gap costuma ser a manchete.
4. **Indicadores de baseline:** a tabela com valor, método de medição e benchmark (com fonte), quando houver. É o "antes" contra o qual tudo será medido.
5. **Top 3 gargalos.** Para cada um:
   - evidência;
   - indicador;
   - causa provável;
   - custo anual (conservador / base / otimista).

   Três, não dez: foco vende e se executa.
6. **Solução proposta:**
   - a classificação nos 4 buckets;
   - a **menor ação útil** (o que, onde vive, gates de aprovação, a única métrica que deve mover).
7. **ROI e multiplicadores:** a tabela de cenários, liderada pelo conservador, e os multiplicadores operacionais.
8. **Evals e governança:**
   - como provar que funciona antes do go-live (casos e critério);
   - quem aprova o quê;
   - o que o agente nunca faz sozinho.
9. **Checkpoints de medição:** 3 e 6 meses, contra o baseline.
10. **Premissas e limitações:** a lista numerada, com a premissa mais sensível destacada.

**Apêndice:** os cálculos reproduzíveis (o JSON ou a saída dos scripts de `bottleneck-costing` e `roi-multiplier`), as fontes com links e datas, e as frases literais das entrevistas, sem nomes.

## Regras de escrita

- **PT-BR, direto, sem jargão de consultoria.** "Faturas voltam para correção 1 em cada 5 vezes", não "há oportunidades de otimização no fluxo de AP".
- **Todo número rastreável** a uma fonte, a um script ou a uma premissa listada. Estimativa leva `~`. Arredonde para o que o dado sustenta: R$ 510 mil, não R$ 509.773,42.
- **Moeda em R$ com separador pt-BR**, períodos explícitos ("anual", "por mês") e datas das fontes.
- **Sem dados pessoais:** papéis no lugar de nomes, agregados no lugar de registros. Nada de CPF, e-mails ou dados de clientes finais.
- **Tabelas para números, prosa curta para interpretação.** Cada tabela é seguida de uma frase com o "e daí?".
- **Diga o que não se sabe.** Uma seção de limitações forte aumenta a confiança no resto.

## Formato de saída

- **Padrão:** arquivo markdown `state-of-work-<empresa-ou-area>-<AAAA-MM>.md` no diretório de trabalho.
- **Se pedirem outro formato** (PDF, docx, slides): gere a partir do markdown, com a skill ou ferramenta correspondente, se existir.
- **No modo conectado ao Forward:** os dados de oportunidades e do grafo vêm do MCP `forward`. Cite o run de origem.

Antes de entregar, passe pela checklist do fim do `assets/template.md`.
