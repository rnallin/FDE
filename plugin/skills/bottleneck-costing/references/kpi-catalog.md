# Catálogo de indicadores por área

Cada indicador traz:

- a fórmula, calculada por script sobre os dados;
- o sinal de gargalo;
- o tipo de custo mais comum (ver `SKILL.md`).

Os limiares são pontos de partida para investigar, não verdades de mercado. Compare sempre com o histórico da própria empresa ou com um benchmark citado.

## Contábil e financeiro

| Indicador | Fórmula | Sinal de gargalo | Tipo de custo |
|---|---|---|---|
| Dias para fechar | dia útil em que o fechamento é concluído (D+n) | n crescente ou maior que D+5 | `labor`, `rework` |
| Lançamentos manuais % | manuais ÷ total de lançamentos | alto, ou subindo | `labor` |
| Ajustes pós-fechamento | ajustes após o fechamento ÷ mês | qualquer recorrência | `rework`, `errors` |
| Conciliação automática % | itens conciliados automaticamente ÷ total | baixo | `labor` |
| Itens em aberto > 30 dias | contagem e valor | crescente | `errors`, `working_capital` |
| Faturas sem pedido % | faturas sem PO ÷ total | alto | `rework` |
| Divergência NF × pedido % | divergência acima da tolerância ÷ total | alto | `rework` |
| Duplicidade de pagamento | mesmo fornecedor e valor em até 30 dias | qualquer | `errors` |
| Toques por fatura | eventos de status ÷ fatura | maior que 3 | `labor`, `rework` |
| Custo por fatura processada | custo total de AP ÷ faturas | acima do histórico | `labor` |
| PMR (DSO) | contas a receber ÷ receita × 365 | acima do prazo concedido | `working_capital` |
| PMP (DPO) | fornecedores ÷ custo × 365 | muito abaixo do prazo negociado | `working_capital` |
| Ciclo de caixa | PME + PMR − PMP | crescente | `working_capital` |
| Re-pedidos na cobrança % | clientes cobrados mais de uma vez ÷ total | alto | `labor`, `working_capital` |
| Re-pedidos de documentos (BPO) % | pedidos repetidos ao cliente ÷ total | alto | `rework` |
| Devoluções do revisor/sócio % | trabalhos devolvidos ÷ total | alto | `rework` |

## Vendas

| Indicador | Fórmula | Sinal de gargalo | Tipo de custo |
|---|---|---|---|
| Win rate por etapa | ganhos ÷ (ganhos + perdidos) | queda numa etapa específica | `lost_revenue` |
| Ciclo de venda | dias da criação ao fechamento | crescente | `working_capital`, `lost_revenue` |
| Reuniões com dor quantificada % | reuniões com Metrics/Implication ÷ total | baixo | `lost_revenue` |
| Comprador econômico identificado % | oportunidades com EB ÷ total | baixo em deals grandes | `lost_revenue` |
| Próximo passo com data % | reuniões com próximo passo datado ÷ total | baixo | `lost_revenue` |
| Talk ratio do vendedor | tempo de fala do vendedor ÷ tempo total | maior que ~60% | (sintoma) |
| Atraso de atualização do CRM | horas entre a reunião e a atualização | alto | `labor` |

## Suporte e operações

| Indicador | Fórmula | Sinal de gargalo | Tipo de custo |
|---|---|---|---|
| Tempo até o primeiro toque | criação até a primeira ação | alto | `lost_revenue`, `errors` |
| Resolução no primeiro contato % | resolvidos sem reabrir ÷ total | baixo | `rework` |
| Reabertura % | reabertos ÷ fechados | alto | `rework` |
| Roteamento errado % | redirecionados ÷ total | alto | `rework` |
| Straight-through rate | casos sem toque humano ÷ total | baixo | `labor` |
| Backlog envelhecido | casos com mais de X dias | crescente | `errors` |
