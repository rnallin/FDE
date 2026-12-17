# Forward — AI Forward Deployed Engineer

O Forward é um **AI FDE como serviço**: a empresa se cadastra, conecta seus sistemas via **MCP ou API**, e o agente mapeia a operação, propõe automações com governança e prova o ROI.

## Os 3 resultados

1. **Mapa da Operação em dias, não meses** — processos reais, loops, gargalos e permissões; cada etapa classificada em 4 buckets (eliminar / código / agente / humano); oportunidades ranqueadas em R$.
2. **Automação em produção, com governança** — agentes que agem via MCP/API com RBAC, redação de PII, aprovação humana durável, audit log e read-only por padrão.
3. **ROI comprovado** — evals sobre dados reais antes do go-live + dashboard de tempo economizado, custo por departamento e straight-through.

## Arquitetura

```mermaid
graph TD
  Site["Site + Console (Next.js App Router)"] --> Services["Service layer (lib/services)"]
  API["REST /api/v1 · Servidor MCP /api/mcp"] --> Services
  Services --> Harness["Harness: grafo de estados (lib/harness)"]
  Harness --> Connectors["Conectores: demo, CSV, Postgres RO, OpenAPI, MCP"]
  Harness --> Model["Model port (Claude / GPT / mock + PII redaction)"]
  Services --> DB[("Postgres — PGlite dev / Supabase prod")]
  Harness --> DB
  Model --> DB
```

### O loop (harness)

`discover → map → prioritize → approve_plan → design → eval → approve_deploy → deploy → observe → improve → done`

Cada nó é uma função `(state, ctx) => Transition` com checkpoint em `runs`/`run_steps` — o run é retomável a partir do banco. Os nós `approve_plan` e `approve_deploy` pausam o run numa aprovação humana durável (`approvals`), que retoma o grafo ao ser decidida.

### Operating Graph

`graph_nodes` (system, process, step, role, data_asset, permission, opportunity, agent) + `graph_edges` (step_of, next, loops_back_to, runs_on, owned_by, reads, writes, can_access, automates) — visualizado em `/app/graph` (React Flow).

## Quick start local

```bash
cd service
npm install
cp .env.example .env.local   # sem chaves de IA = modo mock determinístico
npm run db:migrate           # PGlite embutido em ./.data/pglite
npm run db:seed              # usuário demo + org Acme + conector demo + briefing
npm run dev                  # http://localhost:3000
```

Login demo: `demo@forward.dev` / `forward-demo-123`. Com `ANTHROPIC_API_KEY` ou `OPENAI_API_KEY` o modelo real substitui o mock (ver `MODEL_REASON`/`MODEL_CLASSIFY`).

## Scripts

| Script | O que faz |
|---|---|
| `dev` / `build` / `start` / `lint` / `typecheck` | Next.js + ESLint + tsc |
| `test` | Vitest (unit + integração, PGlite em memória) |
| `test:e2e` | Playwright (signup → auditoria → aprovações → ROI → MCP/API) |
| `db:generate` / `db:migrate` / `db:seed` | drizzle-kit, migração, seed demo |

## Layout

```
app/(marketing)/   landing (dark), login, signup
app/(console)/app/ console: overview, onboarding, runs, graph, opportunities,
                   approvals, evals, roi, agents, connectors, chat, audit, settings
app/api/           auth (Better Auth), v1 (REST), mcp (servidor MCP), cron
components/        ui (shadcn-style), marketing/
lib/
  db/              schema Drizzle, client (PGlite|postgres-js), migrations
  governance/      rbac, crypto (AES-256-GCM), pii, audit, approvals
  agent/           model port (router+mock+PII), toolLoop, prompts
  connectors/      demo, csv, postgres (read-only), openapi, mcpClient, registry
  harness/         runner, nós do loop, graphBuilder, context
  automations/     ticketTriage, order_expedite, registry
  evals/ roi/      pass^k harness, métricas de ROI
  services/        camada de serviço usada por páginas, REST e MCP
  session.ts       getActor (páginas), requireActor, getApiActor (API keys)
```

## Modelo de segurança

- Isolamento por `org_id` em todas as tabelas de tenant; `scoped()` bloqueia cross-tenant.
- RBAC `owner > admin > operator > viewer`; permissões checadas em cada nó do harness e em todo serviço.
- Credenciais de conectores criptografadas (AES-256-GCM, `ENCRYPTION_KEY`).
- Todo prompt passa por redação de PII (e-mail, CPF, CNPJ, SSN, cartão Luhn, telefone) antes do provedor — inclusive no mock.
- Escritas em sistemas externos só via approval gate; decisões de aprovação **nunca** são expostas via MCP.
- API keys `fwd_<base64url>` armazenadas como sha256; mostradas uma única vez.

## Adicionar um conector

1. Crie `lib/connectors/meu.ts` implementando `Connector` (`snapshot`, `listTools`, `callTool`).
2. Registre o tipo em `lib/connectors/registry.ts` (`loadConnector`) e no enum do schema.
3. Config vai criptografada em `connectors.config_encrypted`.

## Adicionar uma automação

1. Implemente `run(input)` + `evalMatch(expected, actual)` em `lib/automations/`.
2. Registre a chave em `automations` e mapeie `processKey → automationKey` em `prioritize.ts`.
3. Se houver dados rotulados, o harness gera o eval set e aplica o gate de pass rate.
