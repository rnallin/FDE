---
name: sales-call-audit
description: Audita reuniões e ligações de vendas com SPIN Selling e MEDDPICC. Pontua cada call e cada vendedor, mede talk ratio e qualidade das perguntas, encontra lacunas de descoberta e qualificação, traduz o resultado em risco de pipeline em R$ e propõe coaching e agentes de apoio. Use sempre que o usuário compartilhar transcrições, gravações transcritas, notas de reunião ou exports do Gong, Fireflies, Zoom, Meet ou Teams; quando pedir para avaliar vendedores, SDRs ou AEs; ou quando quiser entender por que negócios são perdidos, melhorar conversão ou qualificação, deixar o forecast confiável ou montar um plano de coaching de vendas. Vale mesmo que ele não cite SPIN nem MEDDPICC.
---

# Auditoria de reuniões de vendas (SPIN + MEDDPICC)

Reuniões de vendas são o processo menos medido de uma empresa e um dos que mais custam. O gestor ouve 2% das calls e o forecast é um palpite. Esta skill audita **todas** as calls com duas lentes complementares:

- **SPIN Selling (Rackham):** a qualidade da *descoberta*. Mostra se o vendedor faz o cliente sentir a implicação do problema e o valor da solução, ou se só pergunta sobre a situação atual.
- **MEDDPICC:** a qualidade da *qualificação*. Mostra se a oportunidade tem métrica, comprador econômico, critérios, processo de decisão e de papelada, dor, champion e concorrência mapeados.

Siga o ciclo da skill `fde-audit`. Esta skill traz o método específico.

## Privacidade antes de tudo

Gravações de reunião envolvem dados pessoais de terceiros (LGPD).

- Confirme que a empresa tem base legal ou consentimento para analisá-las.
- No relatório:
  - **vendedores aparecem por código** (AE-1, AE-2), a menos que a empresa peça nomes para coaching individual;
  - **clientes nunca aparecem por nome**;
  - citações de evidência são curtas e sem nomes, empresas, telefones ou e-mails.

## Passo a passo

1. **Inventário:**
   - número de calls;
   - período;
   - vendedores;
   - tipo de call (descoberta, demo, negociação);
   - se há dados do CRM (etapa, valor, ganho ou perdido) para cruzar.
2. **Métricas determinísticas, por script:**
   ```bash
   python scripts/talk_metrics.py metrics transcricoes/*.vtt --rep "AE-1"
   python scripts/talk_metrics.py questions transcricoes/call-07.txt --rep "AE-1" > perguntas.jsonl
   ```
   O script devolve:
   - talk share (por duração, em VTT, ou por palavras);
   - turnos;
   - o maior monólogo;
   - o número de perguntas por pessoa.

   Formatos aceitos: VTT e texto no formato "Falante: texto".
3. **Rotule com julgamento.** É aqui que você entra:
   - classifique cada pergunta do vendedor como S, P, I ou N;
   - pontue cada elemento MEDDPICC como 0, 1 ou 2, com uma evidência curta;
   - marque se houve próximo passo com data.

   As âncoras de pontuação estão em `references/rubrics.md`. Siga-as para que duas auditorias da mesma call deem o mesmo resultado.
4. **Agregue, por script:** grave os rótulos em `rotulos.json` (formato no topo do script) e rode:
   ```bash
   python scripts/talk_metrics.py count rotulos.json
   ```
   Não some nem calcule médias de cabeça: com dezenas de calls, um erro de conta invalida o coaching.
5. **Cruze com resultado, se houver CRM.** Compare o win rate das oportunidades com e sem cada elemento MEDDPICC (por exemplo, com e sem comprador econômico identificado). Mostre o n de cada grupo. Com menos de cerca de 10 por grupo, trate como indício, não como conclusão.
6. **Traduza em R$** com a skill `bottleneck-costing`, tipo `lost_revenue`: oportunidades por ano × gap de win rate × ticket médio × margem. Exemplo: "deals sem comprador econômico perdem 25 pontos a mais".
7. **Proponha** coaching e agentes (seção abaixo) e calcule o retorno com a skill `roi-multiplier`.

## O que procurar

- **SPIN desequilibrado:** muitas perguntas de Situação, poucas de Implicação e Necessidade de solução. É o padrão mais comum em vendedores júnior: a call vira interrogatório e o cliente não sente urgência.
- **Talk share do vendedor acima de ~60% em descoberta,** ou monólogos longos: pitch antes de diagnóstico.
- **MEDDPICC vazio em etapas avançadas:** deal em negociação sem comprador econômico ou sem processo de papelada é forecast inflado.
- **Próximo passo vago** ("te mando um e-mail"), sem data nem responsável.
- **Padrões por vendedor × padrões do time:** se o time inteiro falha no mesmo elemento, o problema é processo ou treinamento, não pessoa.

## Soluções típicas

| Solução | Bucket | Guardas |
|---|---|---|
| Briefing pré-call (histórico, lacunas MEDDPICC, perguntas de implicação sugeridas) | `agent` | só leitura |
| Atualização do CRM pós-call (MEDDPICC, próximo passo) | `agent` | escreve no CRM só com aprovação do vendedor |
| Scorecard semanal por vendedor e temas de coaching | `plain_code` + `agent` | o gestor conduz o coaching (`human`) |
| Alerta de deal em risco (etapa avançada com lacunas críticas) | `plain_code` | o alerta vai ao gestor, sem ação automática no deal |

## Saída

- **Por call:** uma tabela com:
  - talk share;
  - perguntas S/P/I/N;
  - nota MEDDPICC e as lacunas;
  - se houve próximo passo com data.
- **Por vendedor:**
  - os agregados;
  - 2 forças e 2 temas de coaching, cada um com evidência curta.
- **Time:** os 3 principais gargalos de descoberta e qualificação, com o risco de pipeline em R$ (faixa), a menor ação útil e o ROI conservador.
- **Relatório completo:** use a skill `state-of-work-report`.
