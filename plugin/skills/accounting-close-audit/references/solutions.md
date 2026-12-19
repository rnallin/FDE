# Padrões de solução: contábil e financeiro

Cada padrão traz:

- o gatilho;
- os passos, com o bucket de cada um;
- as guardas (o que o agente nunca faz);
- a saída auditável.

Comece pelo padrão com maior custo no cenário conservador e menor risco.

## 1. Triagem de faturas (AP)

**Gatilho:** nova fatura ou NF de entrada.

1. Extrair o número do pedido, o fornecedor e o valor. *(agente: documentos variados)*
2. Sem pedido → status `sem_pedido` e roteamento ao comprador. *(código)*
3. Divergência NF × pedido acima de 2% → `revisao_humana`. *(código)*
4. Fornecedor fora do cadastro → `revisao_humana`. *(código)*
5. Duplicidade (mesmo fornecedor e valor em até 30 dias) → `rejeitar` e avisar. *(código)*
6. Tudo certo → `apto_a_pagar`. O pagamento em si é **humano** ou segue a alçada aprovada.

**Guardas:**

- nunca pagar acima do pedido sem revisão humana;
- registrar a regra que disparou;
- com o ERP fora do ar, segurar a fatura em vez de supor.

**Saída:** `{fatura_id, decisao: apto_a_pagar | revisao_humana | rejeitar | sem_pedido, motivo, regra}`

## 2. Cobrança escalonada (AR)

**Gatilho:** título vencido.

| Faixa | Situação | Ação |
|---|---|---|
| Suave | 1 a 15 dias, bom histórico | Lembrete cordial, com o responsável da conta em cópia *(agente redige)* |
| Firme | 16 a 45 dias | Pedido direto de pagamento ao contato financeiro *(agente redige)* |
| Escalada | Mais de 45 dias ou contestado | **Humano** liga; o agente só prepara o resumo |

**Guardas:**

- nunca ameaçar nem insinuar ação judicial;
- com ticket de suporte aberto, segurar a cobrança e sinalizar;
- no máximo 1 lembrete a cada 7 dias por cliente;
- enviar pelo sistema oficial, para ficar registrado.

**Saída:** `{titulo_id, faixa, rascunho, enviar_em}`. O envio só acontece depois de aprovado no piloto.

## 3. Conciliação assistida

**Gatilho:** extrato ou arquivo de retorno do banco.

1. Casamento exato por valor, data e documento. *(código)*
2. Casamento aproximado (valor agrupado, data ± n dias, histórico semelhante), com uma sugestão e a confiança. *(agente)*
3. Abaixo do limiar de confiança → fila humana, com a sugestão. *(humano decide)*

**Métrica:** % de conciliação automática e itens com mais de 30 dias.

## 4. Prontidão de fechamento

**Gatilho:** D−3 do fechamento, e depois diariamente.

- **Checklist automático:**
  - conciliações pendentes;
  - provisões recorrentes não lançadas;
  - contas com variação fora do padrão contra a média de 6 meses;
  - documentos faltantes.
- **Saída:** o painel do que trava o fechamento, por responsável. O agente aponta e redige os lembretes; quem ajusta é humano.

**Métrica:** D+n do fechamento e ajustes pós-fechamento.

## 5. Entrada de documentos (escritório contábil / BPO)

**Gatilho:** o cliente envia documentos (e-mail, WhatsApp, portal, foto).

1. Classificar o tipo de documento e o mês de competência. *(agente)*
2. Normalizar para o formato do sistema contábil. *(agente + código)*
3. Comparar com a lista esperada do cliente no mês e gerar um **único** pedido consolidado do que falta. *(código + agente redige)*
4. Lançar de forma provisória e enviar à revisão. *(humano revisa por amostragem, conforme o risco)*

**Métrica:** % de re-pedido ao cliente e % de devolução do revisor.

## 6. Checklist da reforma tributária

Veja `tax-reform-checklist.md`. O agente audita cadastros e parametrizações e gera a lista de pendências. Correções fiscais são aprovadas pelo contador responsável.
