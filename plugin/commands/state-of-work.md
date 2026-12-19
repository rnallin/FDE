---
description: Monta o relatório State of Work (como a operação funciona hoje, gargalos custeados e benchmark de mercado) a partir do Forward ou de arquivos locais.
argument-hint: "[versão do relatório ou arquivos]"
---

Monte o relatório State of Work para: $ARGUMENTS

Use a skill `state-of-work-report` e o template dela.

- **Modo conectado** (tools do servidor MCP `forward` disponíveis):
  - busque o relatório com `get_state_of_work` (passe `version` se $ARGUMENTS for um número);
  - busque a comparação de mercado com `get_benchmarks`;
  - não recalcule números que já vêm do Forward: cite-os com a fonte e as premissas que o próprio relatório traz;
  - inclua as etapas listadas em `unquantifiedLoops` como "ainda não quantificado".
- **Modo local** (sem servidor `forward`):
  - rode a auditoria primeiro com `/forward:audit` sobre os arquivos indicados;
  - depois monte o relatório.

O relatório sai em PT-BR, com:

- resumo executivo;
- gargalos com indicador e custo endereçável bruto em faixa;
- solução por etapa nos 4 buckets;
- ROI com payback;
- premissas e fontes;
- limitações.

Antes de entregar, confira cada valor em R$ com o agente `roi-analyst`.
