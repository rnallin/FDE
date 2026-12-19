---
name: bottleneck-costing
description: Transforma gargalos operacionais em indicadores e em custo anual em R$, com cenários conservador, base e otimista e premissas explícitas. Os gargalos cobertos são horas perdidas, retrabalho e loops, filas e atrasos, capital de giro parado, erros, multas e receita perdida. Use sempre que alguém perguntar "quanto isso custa?", "quanto perdemos com esse retrabalho?", "qual o custo desse atraso?", ou precisar precificar uma ineficiência antes de propor automação, montar um business case ou priorizar oportunidades. Vale também para traduzir indicadores como DSO/PMR, tempo de ciclo, taxa de reabertura, horas de fechamento ou win rate em dinheiro.
---

# Custo de gargalos

Um gargalo só entra na pauta da diretoria quando vira R$. Esta skill transforma o gargalo em custo de um jeito que um controller consegue refazer: fórmula explícita, fonte de cada parâmetro, três cenários e o cálculo feito por código.

## Passo a passo

1. **Nomeie o gargalo e o indicador** que o mede, por exemplo "faturas voltam para correção: taxa de loop de 22%". Gargalo sem indicador é opinião.
2. **Escolha o tipo de custo** (tabela abaixo). Um gargalo pode ter mais de um tipo, mas nunca conte a mesma hora duas vezes (ver "Armadilhas").
3. **Levante cada parâmetro com a fonte:**
   - dado da empresa, como export, log ou folha;
   - dado público, como RAIS/CAGED para salário por cargo ou Selic/CDI para custo de capital;
   - premissa de mercado, marcada com `~`.
4. **Defina os três cenários:**
   - **conservador** = o menor custo plausível;
   - **base** = a melhor estimativa;
   - **otimista** = o maior custo plausível.

   O conservador é o que sustenta uma promessa ao CFO.
5. **Calcule com o script.** Não faça a conta de cabeça:
   ```bash
   python scripts/cost_model.py gargalos.json         # tabela markdown
   python scripts/cost_model.py gargalos.json --json  # para o relatório ou o ROI
   ```
   O formato de entrada está no topo de `scripts/cost_model.py`. Qualquer parâmetro aceita um número ou `{conservative, base, optimistic}`.
6. **Aponte a premissa mais sensível:** a que, se estiver errada, mais muda o total. Diga qual dado a confirmaria.

## Tipos de custo

| Tipo | Quando | Fórmula anual |
|---|---|---|
| `labor` | Tempo de toque em tarefa manual | volume/mês × min/unidade ÷ 60 × custo-hora × 12 |
| `rework` | Loops, devoluções, re-pedidos, reaberturas | volume/mês × taxa de loop × min/loop ÷ 60 × custo-hora × 12 |
| `working_capital` | Atraso que prende caixa (PMR alto, faturamento atrasado, cobrança lenta) | dias excedentes × receita anual ÷ 365 × custo de capital anual |
| `errors` | Multas, juros, estornos, pagamentos em duplicidade | eventos/mês × custo por evento × 12 |
| `lost_revenue` | Negócios perdidos por falha de processo (qualificação, follow-up, SLA) | oportunidades/ano × gap de perda × ticket médio × margem bruta |
| `fixed` | Custo direto conhecido (licença ociosa, terceirização) | custo anual |

### Custo-hora carregado

Use, nesta ordem de preferência:

1. o custo-hora informado pela empresa (folha + encargos);
2. salário do cargo × (1 + encargos) ÷ horas produtivas/mês.

Se faltar o dado da empresa:

- **Salário:** use a mediana do cargo (CBO) na RAIS/Novo CAGED da região, citando a fonte e o ano.
- **Encargos CLT:** use a faixa `~0,7 / 0,8 / 1,0` sobre o salário, marcada como premissa de mercado a validar com o RH ou a contabilidade.
- **Horas produtivas:** use `~160 h/mês`. A jornada contratual de 44 h/semana dá cerca de 220 h, menos férias, pausas e reuniões.

### Custo de capital

Use, nesta ordem de preferência:

1. a taxa que a empresa usa (WACC, custo da dívida, CDI + spread da linha de capital de giro);
2. a Selic média do período, como piso.

Cite a data da taxa.

## Armadilhas que derrubam o número

- **Dupla contagem:** o tempo do loop já está no `rework`, então não some de novo em `labor`. Capital de giro e juros pagos sobre a mesma dívida são o mesmo dinheiro.
- **Custo de oportunidade vendido como economia:** horas liberadas só viram R$ se forem realocadas ou evitarem contratação. Deixe isso explícito ou mantenha só no cenário otimista.
- **Anualizar a sazonalidade:** um mês de pico × 12 infla tudo. Use a média de pelo menos 3 meses ou diga que o número é sazonal.
- **Capital de giro tem duas partes:** o `working_capital` mede o custo anual de carregar o caixa preso. Reduzir os dias também **libera caixa uma única vez** (dias × receita diária). Mostre esse valor separado, como "caixa liberado (único)", e nunca some no custo anual.
- **Amostra pequena:** com menos de cerca de 30 eventos, mostre o n e alargue a faixa.

## Saída

Feche com:

- a tabela do script;
- as fontes por parâmetro;
- a premissa mais sensível.

Para ROI, passe o JSON do script para a skill `roi-multiplier`. Para catálogos de indicadores por área, veja `references/kpi-catalog.md`.
