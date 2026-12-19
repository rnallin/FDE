---
name: accounting-close-audit
description: Audita processos contábeis, fiscais e financeiros em empresas, escritórios de contabilidade e BPOs financeiros. Cobre fechamento mensal, contas a pagar (faturas, NF × pedido, duplicidades), contas a receber e cobrança (aging, PMR/DSO), conciliações bancárias e entre sistemas, entrada de documentos de clientes e prontidão para a reforma tributária (CBS/IBS). Encontra gargalos, mede e custeia cada um e propõe agentes com aprovação humana. Use sempre que o usuário mencionar fechamento contábil, conciliação, AP/AR, notas fiscais, faturas, cobrança, inadimplência, DSO, PMR, plano de contas, razão, SPED, ERP (TOTVS, Omie, SAP, NetSuite, Conta Azul), BPO financeiro, escritório contábil ou reforma tributária. Vale também quando ele só compartilhar um export financeiro e perguntar o que está errado ou como melhorar.
---

# Auditoria contábil e financeira

Back-office financeiro é o terreno ideal para um FDE:

- muito volume;
- regras claras misturadas com exceções que pedem julgamento;
- dados estruturados em ERPs;
- custo de erro alto (multa, pagamento duplicado, caixa preso).

A reforma tributária (transição CBS/IBS de 2026 a 2033) obriga as empresas a revisar cadastros, parametrização e processos fiscais. É o momento natural para uma auditoria.

Siga o ciclo da skill `fde-audit`. Esta skill traz o conhecimento específico da área.

## 1. Delimite os subprocessos

| Subprocesso | Etapas típicas | Onde o tempo vaza |
|---|---|---|
| **P2P / contas a pagar** | recebimento da NF → match com pedido e recebimento → aprovação → lançamento → pagamento | faturas sem pedido, divergências, aprovações paradas, duplicidades |
| **O2C / contas a receber** | faturamento → envio → cobrança → baixa → conciliação | faturamento atrasado, cobrança manual repetida, baixa sem conciliação |
| **R2R / fechamento** | cortes → provisões → conciliações → ajustes → demonstrações | lançamentos manuais, conciliações em planilha, ajustes pós-fechamento |
| **Fiscal** | apuração → obrigações acessórias → guias | cadastro tributário errado, retrabalho de apuração, multas por atraso |
| **Escritório contábil / BPO** | entrada de documentos do cliente → classificação → lançamento → revisão → entrega | formatos diferentes, re-pedidos ao cliente, devoluções do revisor/sócio |

## 2. Peça os dados certos

Exports bastam, sem acesso de escrita:

- **Razão ou lançamentos:** data, conta, valor, histórico, origem manual ou automática, usuário (pseudonimizado).
- **AP:** faturas com fornecedor, valor, pedido, datas de entrada, aprovação e pagamento, status, log de status.
- **AR:** títulos com cliente (pseudonimizado), emissão, vencimento, pagamento, valor, e o histórico de cobrança.
- **Conciliações:** itens conciliados e em aberto, com idade.
- **Calendário de fechamento:** o planejado e o realizado dos últimos 6 a 12 meses.
- **Escritório/BPO:** a lista de documentos pedidos por cliente e os pedidos repetidos.

Se só houver entrevista, use `fde-audit/references/discovery-questions.md` (seção contábil) e marque tudo como `~`.

## 3. Receitas de análise

Calcule tudo por script.

- **Fechamento:**
  - D+n por mês e tendência;
  - % de lançamentos manuais;
  - ajustes após o fechamento;
  - conciliações ainda abertas no D+n.
- **AP:**
  - % de faturas sem pedido;
  - % com divergência NF × pedido acima da tolerância (comece por 2%);
  - suspeitas de duplicidade (mesmo fornecedor e valor, em até 30 dias);
  - toques por fatura (eventos de status);
  - tempo entrada → pagamento;
  - pagamentos fora do vencimento (multa e juros, ou desconto perdido).
- **AR:**
  - aging por faixa (0–15, 16–45, 46–90, mais de 90 dias);
  - PMR × prazo concedido;
  - % de clientes cobrados mais de uma vez;
  - promessas de pagamento quebradas.
- **Conciliação:** % automática e itens com mais de 30 dias (quantidade e valor).
- **Escritório/BPO:**
  - etapas reais × declaradas;
  - % de re-pedido de documento;
  - % de devolução do revisor;
  - formatos de entrada por cliente.

  Um caso real do playbook: o escritório achava que tinha 6 etapas e tinha 14; a cobrança de documentos precisava de re-pedido em 70% dos casos e o sócio devolvia 35% dos trabalhos.

Para comparar com o mercado:

- **Modo conectado:** use os benchmarks do Forward. São calculados de dados públicos da CVM: PMR, ciclo de caixa e despesas administrativas sobre receita, por setor.
- **Sem benchmark:** compare com a série histórica da própria empresa.

Benchmark de companhia aberta não é igual a empresa média de capital fechado. Diga isso no relatório.

## 4. Custeie

Use a skill `bottleneck-costing`. Mapeamento típico:

| Gargalo | Tipo de custo |
|---|---|
| retrabalho de faturas, re-pedidos, devoluções | `rework` |
| digitação e conferência manual | `labor` |
| PMR acima do prazo, faturamento atrasado | `working_capital` (mostre também o caixa liberado único) |
| duplicidades, multas, juros, descontos perdidos | `errors` |

## 5. Proponha soluções com governança

Os padrões estão em `references/solutions.md`. Eles cobrem:

- triagem de faturas;
- cobrança escalonada;
- conciliação assistida;
- prontidão de fechamento;
- entrada de documentos;
- checklist da reforma tributária.

**O agente nunca faz sozinho:**

- **Pagar, estornar ou baixar títulos:** sempre com aprovação humana.
- **Lançar acima de um limite em R$, ou em contas sensíveis:** precisa de aprovação.
- **Ameaçar ou insinuar cobrança judicial:** é uma decisão humana.
- **Alterar parametrização fiscal:** só propõe; quem aprova é o contador responsável.

## 6. Reforma tributária: prontidão

Use `references/tax-reform-checklist.md` para avaliar a prontidão. **Confirme as regras e datas vigentes em fonte oficial** (Receita Federal, Comitê Gestor do IBS, LC 214/2025 e regulamentações posteriores) antes de afirmar qualquer prazo ou alíquota. A regulamentação ainda evolui, e um prazo errado num relatório de auditoria é grave.

## Saída

Entregue o relatório pela skill `state-of-work-report`, com:

- os subprocessos auditados;
- os top 3 gargalos custeados;
- a menor ação útil com aprovação humana;
- o ROI conservador.
