@AGENTS.md

## Notas para o Claude Code

**Subagentes de desenvolvimento** (em `.claude/agents/`):

| Subagente | Use quando |
|---|---|
| `security-reviewer` | Antes de concluir mudanças em auth, governança, conectores, MCP, API keys ou dados de cliente |
| `roi-reviewer` | Antes de publicar qualquer relatório, página ou pitch com valores em R$ |
| `evidence-researcher` | Para levantar ou validar fontes públicas e benchmarks para o State of Work |

**Skills de desenvolvimento** (em `.claude/skills/`): `add-audit-pack`, `add-connector`, `public-data-ingest` e `security-checklist`.

**Outras notas:**

- **Plugin do produto, para testar localmente:** `claude --plugin-dir ./plugin`. Depois rode `/forward:audit` sobre os arquivos de `shared/cases/`.
- **Skills e agentes do produto:** estão em `plugin/`. Ao criar ou editar uma delas, use a skill `skill-creator` para revisar a descrição (gatilho) e testar.
- **Modelos Claude:** antes de mudar `service/lib/agent/model.ts`, confirme os IDs e preços atuais com a skill `claude-api`.
- **Mudanças grandes:** planeje primeiro. O plano aprovado do Forward 2.0 define as fases:
  0. regras;
  1. research;
  2. audit packs;
  3. plugin;
  4. monitoramento;
  5. site.
