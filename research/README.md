# State of Work: motor de evidências

Baixa dados públicos, calcula benchmarks e custos em R$ e gera o relatório **State of Work** do Forward. O primeiro vertical é Contabilidade & BPO.

## Rodar

Na raiz do repositório:

```bash
make research        # baixa o que falta, calcula e gera research/out/
make research-test   # testes sem rede, mais ruff
```

Ou dentro de `research/`:

```bash
uv run sow build contabilidade             # tudo
uv run sow build contabilidade --offline   # sem baixar nada, só com o cache
uv run sow fetch                           # só os downloads
uv run sow stage                           # só os Parquet
```

A primeira execução baixa cerca de 1,3 GB. As seguintes usam o cache e levam segundos. `--refresh` baixa tudo de novo.

## Saídas

| Arquivo em `out/` | Conteúdo |
|---|---|
| `state_of_work_contabilidade_2026.md` | Relatório em PT-BR |
| `state_of_work_contabilidade_2026.json` | Mesmo conteúdo no contrato usado pelo site e pela tabela `benchmarks` |
| `charts/*.svg` | Série anual (P25, P50, P75) dos indicadores contínuos |
| `checksums_contabilidade_2026.txt` | SHA-256, data e URL de cada arquivo baixado |

O contrato do JSON é validado em `src/state_of_work/report/schema.py`. Em cada problema, `costBrl` e `roi` trazem a média por companhia de porte médio, puxada por poucas empresas. `typicalCompany` traz a empresa mediana e a fração das empresas em que o agente se paga. Mostre os dois lado a lado. Para gravar os benchmarks no Forward: `npm run benchmarks:import`, em `service/`.

## Como funciona

| Etapa | Módulo | O que faz |
|---|---|---|
| Ingestão | `ingest/` | Baixa uma vez, registra SHA-256, lê ZIP e 7z com lista de nomes permitidos e limite de tamanho |
| Padronização | `transform/` | Converte latin-1, escala e datas para Parquet em `data/staging/` |
| Análise | `analysis/` | Percentis, gaps, R$ e ROI em DuckDB |
| Relatório | `report/` | JSON, Markdown, gráficos e conferência |

Regras que o código garante:

- **Todo número sai de SQL.** O `Classifier` só rotula trechos de pareceres.
- **O build para se a conferência divergir.** Três números são recalculados dos arquivos brutos, sem DuckDB.
- **O build para se o ranking mudar de natureza.** Se nenhum problema se pagar, ou se a qualidade do reporte entrar no top 3, o texto precisa de revisão.
- **Dados baixados não são confiáveis.** Ficam em `data/raw/<fonte>/` (fora do git), e a CLI se reexecuta com `python -I`.

## Classificador

Sem chave, roda o `KeywordClassifier`, determinístico. Se `AI_GATEWAY_API_KEY` existir, o `GatewayClassifier` usa os mesmos modelos do `service/` (`MODEL_DECIDE` e `MODEL_DECIDE_FALLBACK`). Ele remove CPF, e-mail, telefone e CRC do texto, não envia trechos com sinais de injeção e volta às palavras-chave em caso de erro. `SOW_GATEWAY_MAX_CALLS` limita as chamadas (padrão: 5.000). Esse caminho só foi testado com cliente simulado.

## Mudar premissas

| Premissa | Onde |
|---|---|
| Taxas de captura e solução de cada problema | `analysis/problems.py` |
| Custo da plataforma, encargos, horas por mês | `analysis/costing.py` |
| Faixas de porte e setores excluídos | `analysis/warehouse.py` |
| Prazos legais de entrega | `analysis/indicators.py` |
| Fontes e licenças | `sources.yaml` |

Para incluir uma fonte nova, siga `.claude/skills/public-data-ingest/SKILL.md`. Depois de mudar qualquer valor em R$, passe o relatório pelo subagente `roi-reviewer`.
