# State of Work: <área ou processo> · <empresa>

> **Período analisado:** <mês/ano a mês/ano> · **Data:** <AAAA-MM-DD> · **Versão:** rascunho | revisado | aprovado para piloto
> **Preparado por:** Forward (auditoria FDE) · **Escopo:** <áreas e sistemas>

## 1. Sumário executivo

<Até 3 frases: o que o processo faz, quanto custa hoje (faixa) e o que a primeira automação compra (métrica + ROI conservador).>

## 2. Escopo e fontes

| Fonte | Tipo | Período | Volume | Observação |
|---|---|---|---|---|
| <export do ERP> | sistema | <> | <n linhas> | <> |
| <entrevista: analista de AP> | human API | <data> | <duração> | <> |

## 3. Processo declarado × processo real

| | Declarado | Real |
|---|---|---|
| Etapas | <> | <> |
| Tempo de ciclo | <> | <> |
| Loops de retrabalho | <> | <> |

<Uma frase sobre o gap.>

### Mapa real das etapas

| # | Etapa | Sistema | Papel | Tempo típico | Volta para | Bucket |
|---|---|---|---|---|---|---|
| 1 | <> | <> | <> | <> | <— ou #> | eliminar / código / agente / humano |

## 4. Indicadores de baseline

| Indicador | Valor | Método de medição | Benchmark (fonte) |
|---|---|---|---|
| <> | <> | <script / export / amostra n=> | <P50 do setor: … (CVM DFP 2024)> |

<E daí? Uma frase.>

## 5. Top 3 gargalos

### 5.1 <Nome do gargalo>

- **Evidência:** <o que os dados mostram, com n>
- **Indicador:** <valor de baseline>
- **Causa provável:** <>
- **Custo anual:** conservador <R$> · base <R$> · otimista <R$> (fórmula em §A1)

### 5.2 <…>

### 5.3 <…>

## 6. Solução proposta

**Classificação nos 4 buckets:**

- **Eliminar:** <etapas e por quê>
- **Código:** <regras determinísticas>
- **Agente:** <julgamento com histórico de dados>
- **Humano:** <aprovação, negociação, assinatura, pagamento>

Etapas redesenhadas: <n> (de <n>).

**Menor ação útil (piloto):**

| Campo | Resposta |
|---|---|
| O que automatiza | <> |
| Tipo | agente lado a lado / agente em segundo plano |
| Onde vive | <sistema> |
| Gates de aprovação e rollback | <> |
| Métrica que deve mover | <uma só> |

## 7. ROI e multiplicadores

| | Conservador | Base | Otimista |
|---|---:|---:|---:|
| Benefício anual | | | |
| Custo recorrente anual | | | |
| Investimento inicial | | | |
| ROI ano 1 | | | |
| Multiplicador | | | |
| Payback | | | |

| Multiplicador operacional | Antes | Depois | Fator |
|---|---:|---:|---:|

## 8. Evals e governança

| Eval | Casos | Critério de aprovação |
|---|---|---|
| <> | <n, incluindo casos difíceis> | <≥ 85% e nenhum erro grave> |

- **O agente nunca faz sozinho:** <pagamentos, envio a clientes, lançamentos acima de R$ X…>
- **Quem aprova:** <papel>

## 9. Checkpoints de medição

| Quando | Compara | Sinal esperado |
|---|---|---|
| 3 meses | baseline × produção | <> |
| 6 meses | baseline × produção | <> |

## 10. Premissas e limitações

1. **<Premissa mais sensível>**: <valor>, <fonte>. Se estiver errada, <impacto>.
2. <>

---

## Apêndice

- **A1. Cálculos:** <saída de cost_model.py e roi.py, ou o JSON>
- **A2. Fontes:** <links e datas de coleta>
- **A3. Frases da human API:** "<…>" (papel)

---

### Checklist antes de entregar (apague esta seção)

- [ ] O sumário tem até 3 frases e cita a faixa de custo e o ROI conservador.
- [ ] Todo R$ tem fórmula no apêndice, uma fonte ou uma premissa listada.
- [ ] Os cenários estão em ordem: conservador ≤ base ≤ otimista.
- [ ] Não há dupla contagem entre gargalos.
- [ ] Não há nomes, CPF, e-mails ou dados de clientes finais.
- [ ] As limitações e a premissa mais sensível estão explícitas.
- [ ] O piloto tem uma única métrica e checkpoints datados.
