---
name: roi-multiplier
description: Calcula ROI, payback e multiplicadores de resultado de uma automação ou agente de IA, em cenários conservador, base e otimista. O cálculo considera o custo do gargalo, a taxa de captura realista e o custo total da solução (plataforma, implantação, tokens do modelo e supervisão humana). Use sempre que alguém quiser montar um business case, justificar um investimento em IA ou automação para o CFO ou a diretoria, ou perguntar "vale a pena?" ou "em quanto tempo se paga?". Vale também para comparar o custo atual com o custo do agente, precificar uma proposta pelo valor gerado ou mostrar multiplicadores como horas liberadas, produtividade por pessoa e redução do tempo de ciclo.
---

# ROI e multiplicadores

O ROI de IA é o ponto em que a maioria das propostas perde credibilidade: promete 10x, esquece o custo de tokens e de supervisão humana, e ninguém consegue refazer a conta. Esta skill faz o contrário:

- parte do custo do gargalo já medido;
- aplica uma taxa de captura defensável;
- inclui todos os custos;
- lidera pelo cenário conservador.

## Entradas

1. **Custo anual do gargalo** por cenário. Venha da skill `bottleneck-costing`, com o JSON do `cost_model.py`.
2. **Taxa de captura:** a fração do custo que a solução elimina de fato. A melhor fonte é o resultado de um piloto ou eval (por exemplo, "o agente resolveu 62% dos casos sem toque humano no eval de 200 casos"). Sem piloto:
   - use a faixa `~0,3 / 0,5 / 0,65` e declare como hipótese a validar;
   - não passe de 0,8 em nenhum cenário (o script avisa). Exceções, supervisão e casos novos sempre sobram.
3. **Custos da solução:**
   - implantação (único);
   - assinatura da plataforma;
   - custo de modelo por item, com base em tokens medidos ou estimados × preço do modelo, sem esquecer retentativas;
   - minutos de supervisão humana por mês (aprovações e revisão de exceções) × custo-hora;
   - outros recorrentes.
4. **Opcional, antes e depois operacional:** tempo de ciclo, itens por pessoa por mês, horas por fechamento.

## Cálculo

Faça por script, não de cabeça:

```bash
python scripts/roi.py caso.json          # tabela markdown
python scripts/roi.py caso.json --json   # para o relatório
```

O formato de entrada está no topo de `scripts/roi.py`. Para reaproveitar a saída do custeio, use `"annual_bottleneck_cost_from": "gargalos.json"`. As definições do ano 1:

- **Benefício** = custo do gargalo × taxa de captura.
- **Custo recorrente** = 12 × (assinatura + itens × custo de modelo + horas de supervisão × custo-hora + outros).
- **ROI** = (benefício − recorrente − implantação) ÷ (recorrente + implantação).
- **Multiplicador** = benefício ÷ (recorrente + implantação). É o "cada R$ 1 investido retorna R$ X".
- **Payback** = implantação ÷ benefício líquido mensal. Se o líquido for ≤ 0, a solução "não se paga".

## Como apresentar

- **Comece pelo conservador.** Exemplo ilustrativo: "No cenário conservador, cada R$ 1 investido retorna R$ 2,1 no primeiro ano; payback em 4 meses." O base e o otimista vêm depois, como potencial.
- **Separe dinheiro que entra no caixa de capacidade liberada.** Horas liberadas só viram R$ se forem realocadas ou evitarem contratação. Mostre-as como multiplicador operacional ("2,4x mais faturas por pessoa"), não como economia, a menos que a empresa confirme a realocação.
- **Amarre a uma métrica e a uma data de checkpoint.** "Medimos em 3 e 6 meses contra o baseline de 22% de retrabalho." ROI sem checkpoint é promessa.
- **Se o conservador não se paga, diga isso.** Proponha um escopo menor, outra oportunidade ou um piloto que gere o dado que falta. Recomendar não fazer também é um bom resultado de auditoria.

## Saída

Inclua:

- a tabela de cenários do script;
- os multiplicadores operacionais, se houver;
- a lista de premissas com fonte;
- a premissa mais sensível;
- a métrica e as datas de checkpoint.
