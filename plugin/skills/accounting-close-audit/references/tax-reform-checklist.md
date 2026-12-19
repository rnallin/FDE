# Prontidão para a reforma tributária (CBS/IBS)

> **Confirme datas, alíquotas e obrigações em fonte oficial antes de citar qualquer uma no relatório.** Fontes: Receita Federal, Comitê Gestor do IBS, LC 214/2025 e regulamentações posteriores. Esta lista serve para **auditar prontidão operacional**, não é orientação tributária. A decisão fiscal é do contador ou do tributarista responsável.

## Contexto, para orientar a auditoria

- A EC 132/2023 e a LC 214/2025 substituem gradualmente PIS/Cofins, IPI, ICMS e ISS por:
  - **CBS** (federal);
  - **IBS** (estados e municípios);
  - Imposto Seletivo.
- A transição começa em **2026**, com um período de teste em que CBS e IBS aparecem nos documentos fiscais, e segue por etapas até **2033**. Por anos, os dois regimes convivem, e isso dobra a carga operacional de parametrização, apuração e conferência.

## Checklist operacional

Status de cada item: OK, parcial, pendente ou não se aplica. Cada item precisa de evidência.

### Cadastros

- [ ] Produtos com NCM revisado e serviços com o código de serviço correto (base para as alíquotas e regimes específicos).
- [ ] Classificação de regimes diferenciados (reduções, isenções, regimes específicos) mapeada por item.
- [ ] Cadastro de clientes e fornecedores com regime tributário atualizado (Simples, Lucro Presumido, Lucro Real).

### Sistemas (ERP / emissor de NF)

- [ ] O ERP e o emissor estão na versão que destaca CBS e IBS nos documentos fiscais, conforme o leiaute vigente.
- [ ] A parametrização convive com o regime antigo durante a transição.
- [ ] Há ambiente de testes e casos de teste por tipo de operação.

### Créditos e apuração

- [ ] O processo para identificar e controlar créditos de CBS/IBS nas aquisições está mapeado.
- [ ] A conciliação entre o apurado e o destacado nos documentos é automatizada ou está planejada.
- [ ] O impacto no fluxo de caixa foi avaliado, incluindo os mecanismos de recolhimento previstos em regulamentação (como o split payment, quando vigente).

### Contratos e preços

- [ ] Contratos de longo prazo com cláusula de reequilíbrio tributário revisada.
- [ ] Simulação de preço e margem por produto ou serviço no novo regime.

### Pessoas e governança

- [ ] Responsável pela reforma definido (dono e prazo).
- [ ] Calendário de marcos da transição acompanhado a partir de fonte oficial.
- [ ] Escritório contábil ou BPO alinhado sobre quem faz o quê.

## Como custear a falta de prontidão

| Risco | Tipo de custo | Exemplo |
|---|---|---|
| Retrabalho de cadastro e parametrização | `labor` | itens × minutos por item |
| Erros de destaque e rejeição de documentos | `errors`, `rework` | rejeições por mês × custo de correção |
| Créditos não aproveitados | `errors` | o valor deixa de ser recuperado |
| Capital de giro | `working_capital` | mudanças de recolhimento que antecipem desembolso |

Todos os parâmetros levam fonte, ou `~` com a premissa escrita.
