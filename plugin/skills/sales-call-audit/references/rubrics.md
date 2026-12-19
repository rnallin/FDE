# Rubricas de pontuação

Âncoras explícitas fazem duas auditorias da mesma call chegarem ao mesmo resultado. Na dúvida entre duas notas, fique com a menor e anote o porquê.

## SPIN: classificar cada pergunta do vendedor

| Tipo | O que é | Exemplos |
|---|---|---|
| **S: Situação** | Fatos sobre o contexto atual. Necessárias, mas cansam o cliente se forem muitas | "Quantas pessoas tem o time financeiro?" · "Qual ERP vocês usam?" |
| **P: Problema** | Dificuldades, insatisfações, riscos | "Onde o fechamento costuma atrasar?" · "Isso dá retrabalho?" |
| **I: Implicação** | Consequências do problema: custo, risco, efeito em outras áreas | "Quando o fechamento atrasa, o que acontece com o reporte ao board?" · "Quanto isso custa em horas extras por mês?" |
| **N: Necessidade de solução** | O cliente verbaliza o valor de resolver | "Se a conciliação fosse automática, o que o time faria com esse tempo?" · "Quanto valeria fechar em D+3?" |

**Regras:**

- Pergunta retórica, de cortesia ou de agenda ("posso compartilhar a tela?") não entra.
- Uma pergunta com duas partes recebe o tipo da parte mais avançada (I ou N vencem S ou P).

**Leitura:** uma descoberta forte tem proporção relevante de I e N. Muitas S com zero I e N indica interrogatório sem urgência.

## MEDDPICC: 0, 1 ou 2 por elemento

**Escala:**

- **0** = ausente;
- **1** = mencionado ou suposto pelo vendedor, sem confirmação do cliente;
- **2** = confirmado pelo cliente, com evidência concreta na call ou no histórico.

| Elemento | 1 (mencionado) | 2 (validado) |
|---|---|---|
| **Metrics** | "Vai economizar tempo" | O cliente quantifica: "hoje fechamos em D+9 e precisamos chegar a D+4" |
| **Economic buyer** | "Acho que o diretor decide" | Nome do cargo confirmado, com acesso ou reunião agendada com quem libera o orçamento |
| **Decision criteria** | Critérios genéricos ("preço e qualidade") | Critérios explícitos e priorizados pelo cliente |
| **Decision process** | "Vamos avaliar internamente" | Etapas, pessoas e datas da decisão descritas |
| **Paper process** | "O jurídico vai olhar" | Passos de compras e jurídico, prazos e documentos mapeados |
| **Identify pain** | Dor genérica | Dor específica, com impacto e dono |
| **Champion** | Contato simpático | Pessoa com influência que vende internamente e compartilha informação |
| **Competition** | "Estamos vendo outras opções" | Alternativas nomeadas (incluindo "não fazer nada" e solução interna) e a posição relativa |

**Próximo passo com data:** `true` só se houver ação, responsável e data acordados na call.

## Evidência

Para cada nota 1 ou 2, registre uma citação curta e de-identificada, ou a referência ao turno (por exemplo, "turno 42"). Nota sem evidência vira 0.

## Formato por call (para o `talk_metrics.py count`)

```json
{"call_id": "call-07", "rep": "AE-1", "outcome": "lost",
 "spin": {"q1": "S", "q2": "S", "q3": "P", "q4": "I"},
 "meddpicc": {"metrics": 1, "economic_buyer": 0, "decision_criteria": 1, "decision_process": 0,
              "paper_process": 0, "identify_pain": 2, "champion": 1, "competition": 0},
 "next_step_dated": false}
```
