# Forward — AI Forward Deployed Engineer

O Forward é um **AI FDE como serviço**: a empresa se cadastra, conecta seus sistemas via **MCP ou API**, e o agente mapeia a operação, propõe automações com governança e mede o ROI contra o ponto de partida.

## Os 3 resultados

1. **Mapa da Operação em dias, não meses** — processos reais, loops, gargalos e permissões; cada etapa classificada em 4 buckets (eliminar / código / agente / humano); oportunidades ranqueadas em R$.
2. **Automação em produção, com governança** — agentes que agem via MCP/API com RBAC, redação de PII, aprovação humana durável, audit log e read-only por padrão.
3. **ROI medido** — evals sobre dados reais antes do go-live e um painel de horas liberadas (capacidade), custo por departamento e itens resolvidos sem pessoa.

## Arquitetura

```mermaid
graph TD
  Site["Site + Console (Next.js App Router)"] --> Services["Service layer (lib/services)"]
  API["REST /api/v1 · Servidor MCP /api/mcp"] --> Services
  Services --> Harness["Harness: grafo de estados (lib/harness)"]
  Harness --> Connectors["Conectores: demo, CSV, Postgres RO, OpenAPI, MCP"]
  Harness --> Model["Model port: Vercel AI Gateway (Jev · Claude · GPT) | direto | mock — com redação de PII"]
  Services --> DB[("Postgres — PGlite dev / Supabase prod")]
  Harness --> DB
  Model --> DB
  Research["research/ (State of Work JSON)"] -->|benchmarks:import| DB
```

### O loop (harness)

`discover → map → diagnose → prioritize → approve_plan → design → eval → approve_deploy → deploy → observe → improve → done`

O nó `diagnose` gera o **State of Work** do cliente (tabela `reports`, versionado por org):

- indicadores calculados em código a partir do snapshot (horas/mês, parcela automatizável, loops de retrabalho, horas em etapas a eliminar) e dos dados do cliente quando há um audit pack (`lib/packs.ts` → `AUDIT_PACKS`, medidas em `lib/audit/measure.ts`);
- custo anual do gargalo em três cenários (conservador, base e otimista), com o custo-hora e a fonte dele (`lib/roi/hourly.ts`);
- comparação com o benchmark de mercado quando existe (quartil, a partir da tabela `benchmarks`);
- o modelo só redige a manchete e os achados, a partir dos números já calculados.

Cada nó é uma função `(state, ctx) => Transition` com checkpoint em `runs`/`run_steps` — o run é retomável a partir do banco. Os nós `approve_plan` e `approve_deploy` pausam o run numa aprovação humana durável (`approvals`), que retoma o grafo ao ser decidida.

### Monitoramento

`lib/monitoring/` cuida do que roda sem ninguém olhando. A agenda fica em `/app/monitoring`.

| Job | Quando | O que faz |
|---|---|---|
| `maintain` | a cada ciclo | expira aprovações, retoma runs decididos e encerra runs parados há mais de 30 min |
| `kpis` | 1 vez por dia | recalcula os indicadores do pack e o acerto dos agentes ativos, **sem chamar modelo**, e compara com o último State of Work |
| `reaudit` | na cadência escolhida | inicia uma auditoria completa, que para na aprovação humana do plano |
| `notify` | a cada ciclo | envia os alertas novos ao Slack da organização |

- **Agendador:** Inngest de hora em hora (`app/api/inngest`) ou o cron diário da Vercel (`app/api/cron/tick`). Os dois chamam as mesmas funções, que podem repetir sem duplicar nada.
- **Piora de indicador:** teste z de duas proporções com 95% de confiança, diferença mínima de 5 pontos percentuais e 30 registros de cada lado (`drift.ts`). Os limites são premissas.
- **Ator:** o sistema age como `operator`. Ele pode auditar, mas nunca aprova.
- **Privacidade:** só ids, status e contagens vão para o Inngest. Erros são trocados por uma mensagem genérica.

Para testar com o Inngest local: `INNGEST_DEV=1 npm run dev` e, em outro terminal, `npx inngest-cli@latest dev -u http://localhost:3000/api/inngest`.

### Orçamento de LLM

`lib/governance/budget.ts` confere o gasto do mês **antes** de cada chamada paga. O orçamento `Geral` vale para a organização toda; os outros, para o departamento. Enquanto a chave é da plataforma, vale também o teto `LLM_MONTHLY_CAP_USD` (padrão de US$ 20, premissa nossa), que o cliente pode baixar, mas não subir. Como o cadastro é aberto, há ainda um teto para todas as organizações juntas, `LLM_PLATFORM_TOTAL_USD` (padrão de US$ 200, premissa nossa), e cada pessoa cria no máximo 10 organizações.

Antes da chamada, o custo estimado é reservado em `usage_events` e depois trocado pelo custo real. Assim, chamadas simultâneas enxergam umas às outras. No limite, a chamada falha com `BudgetExceededError` (HTTP 402) e a organização recebe um alerta.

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

Login demo: `demo@forward.dev` / `forward-demo-123`.

### Modelos

Toda chamada passa pelo `ModelPort` (`lib/agent/model.ts`), que tem dois métodos:

- `generateObject({task: "reason" | "classify"})`: diagnóstico, desenho e narrativa;
- `decide({state, questions})`: classificar, pontuar e rotear com perguntas fechadas (escolha, nota, sim/não). Usa o Jev (`typesafe-ai/jev`) via Gateway; se falhar, cai para o Claude Haiku 5.5 com o mesmo formato de resposta.

Precedência: chave do provedor configurada na org → `AI_GATEWAY_API_KEY` → `ANTHROPIC_API_KEY` → `OPENAI_API_KEY` → mock determinístico. O custo vem do Gateway quando ele informa; senão, da tabela `COST_PER_MTOK`. Ver `.env.example` (`MODEL_REASON`, `MODEL_CLASSIFY`, `MODEL_DECIDE`, `MODEL_DECIDE_FALLBACK`).

## Scripts

| Script | O que faz |
|---|---|
| `dev` / `build` / `start` / `lint` / `typecheck` | Next.js + ESLint + tsc |
| `test` | Vitest (unit + integração, PGlite em memória) |
| `test:e2e` | Playwright (signup → auditoria → aprovações → ROI → MCP/API) |
| `db:generate` / `db:migrate` / `db:seed` | drizzle-kit, migração, seed demo |
| `benchmarks:import` | importa `research/out/state_of_work_*.json` para a tabela `benchmarks` (upsert) |
| `research:sync` | copia o relatório de `research/out/` para o site (`content/research/`) |
| `demo:snapshot` | roda a auditoria de exemplo e grava `public/demo-audit.json` |
| `crypto:check` | abre conexões reais e compara TLS e troca de chaves de cada fornecedor com o inventário |
| `crypto:rotate` | mostra quantas credenciais usam chave ou algoritmo antigo; com `-- --apply`, cifra de novo |

## Layout

```
app/(marketing)/   site público em (site)/, login, signup
app/(console)/app/ console: overview, onboarding, runs, graph, opportunities,
                   approvals, evals, roi, agents, connectors, chat, audit, settings
app/api/           auth (Better Auth), v1 (REST), mcp (servidor MCP), cron
components/        ui (shadcn-style), site/ (página pública; os infográficos vivos ficam em site/diagrams/)
lib/
  db/              schema Drizzle, client (PGlite|postgres-js), migrations
  governance/      rbac, crypto (chave e algoritmo trocáveis), tls, rotation, pii, audit, approvals, budget
  agent/           model port (router+mock+PII), toolLoop, prompts
  connectors/      demo, csv, postgres (read-only), openapi, mcpClient, registry
  harness/         runner, nós do loop (inclui diagnose), graphBuilder, context, datasets
  audit/           medidas dos audit packs (indicadores calculados nos dados do cliente)
  automations/     ticketTriage, apTriage, order_expedite, registry
  evals/           pass^k harness
  monitoring/      jobs em segundo plano, drift de KPI, alertas, funções do Inngest
  roi/             métricas de ROI, cenários e custo do gargalo (porta TS dos scripts do plugin), custo-hora
  site/            simulação da operação viva da home (pura, sem tela)
  content/         textos e dados que o site mostra
  sales/           métricas de call (porta TS do talk_metrics.py) e pontuação SPIN/MEDDPICC via decide
  services/        camada de serviço usada por páginas, REST e MCP
  session.ts       getActor (páginas), requireActor, getApiActor (API keys)
```

## Modelo de segurança

- Isolamento por `org_id` em todas as tabelas de tenant; `scoped()` bloqueia cross-tenant.
- RBAC `owner > admin > operator > viewer`; permissões checadas em cada nó do harness e em todo serviço.
- Credenciais de conectores criptografadas (AES-256-GCM por padrão). Cada valor guarda o algoritmo e o número da chave, então os dois mudam por configuração (`ENCRYPTION_KEYS`, `ENCRYPTION_ALGORITHM`) e `npm run crypto:rotate` cifra os dados antigos de novo.
- Toda conexão de saída usa TLS 1.3 com certificado conferido (`lib/governance/tls.ts`). O inventário de algoritmos, fornecedores e exceções está em `docs/security/crypto-inventory.md`, na raiz.
- Todo prompt passa por redação de PII (e-mail, CPF, CNPJ, SSN, cartão Luhn, telefone) antes do provedor — inclusive no mock.
- Escritas em sistemas externos só via approval gate; decisões de aprovação **nunca** são expostas via MCP nem via REST, e só um usuário humano decide (`assertHuman`).
- API keys `fwd_<base64url>` armazenadas como sha256; mostradas uma única vez. Cada chave tem escopos (`read`, `run:audit`, `score:calls`; novas chaves saem só com `read`) e validade (30, 90 ou 365 dias). Chaves anteriores aos escopos mantêm acesso total até serem trocadas.
- Briefings, relatórios e transcrições são lidos sempre com `org_id`; um `briefingId` de outra org é recusado.
- Transcrições de vendas: nomes dos participantes viram pseudônimos (VENDEDOR, P1, P2…) antes do modelo; o texto vai entre delimitadores com nonce; calls com suspeita de injeção saem com `needsReview`; no máximo 150 perguntas por call.
- Webhook do Slack: só `https://hooks.slack.com/services/…`, guardado criptografado e nunca devolvido pela API ou pela tela.
- Se a chave de modelo da organização não puder ser lida, a chamada falha. Ela nunca passa a usar a chave da plataforma sem avisar.
- Erros inesperados saem como `internal error` na API e no MCP. Só as mensagens escritas por nós chegam ao cliente (`publicError` em `lib/api.ts`).
- Sub-processadores de modelo: Anthropic, OpenAI e, via Vercel AI Gateway, a TypeSafe AI (Jev), que recebe o estado redigido das tarefas `decide` (inclui trechos de transcrições). Registre-os na lista de sub-processadores da LGPD.

## MCP e plugin

O servidor MCP (`/api/mcp`, autenticado por API key) expõe tools de leitura (`get_operation_overview`, `list_opportunities`, `get_operating_graph`, `get_run`, `list_pending_approvals`, `ask_fde`, `get_ai_inventory`, `list_policies`, `get_state_of_work`, `get_benchmarks`, `get_monitoring`) e duas de escrita no próprio Forward: `start_audit` (escopo `run:audit`) e `score_sales_call` (escopo `score:calls`). Nenhuma tool decide aprovações.

O plugin (`plugin/`) se conecta por `plugin/.mcp.json`:

```bash
export FORWARD_URL=http://localhost:3000     # padrão
export FORWARD_API_KEY=fwd_...               # criada em /app/settings/api-keys
claude --plugin-dir ./plugin                 # depois: /forward:audit ou /forward:state-of-work
```

Sem `FORWARD_API_KEY`, os comandos rodam em modo local, só com as skills e os arquivos indicados.

## Adicionar um conector

1. Crie `lib/connectors/meu.ts` implementando `Connector` (`snapshot`, `listTools`, `callTool`).
2. Registre o tipo em `lib/connectors/registry.ts` (`loadConnector`) e no enum do schema.
3. Config vai criptografada em `connectors.config_encrypted`.

## Adicionar uma automação

1. Implemente `run(input)` + `evalMatch(expected, actual)` em `lib/automations/`.
2. Registre a chave em `automations` e mapeie `processKey → automationKey` em `prioritize.ts`.
3. Se houver dados rotulados, declare `labels` (`matches(columns)` e `toCases(rows)`) e `handledWithoutHuman`: o harness gera o eval set, aplica o gate de pass rate e mede o resultado no `observe`.

## Audit packs

Hoje há dois:

- **Contábil** (`contabil`): triagem de faturas de contas a pagar (`ap_invoice_triage`), com regras na ordem sem pedido → divergência > 2% → fornecedor fora do cadastro → duplicata em 30 dias. O eval usa `shared/cases/ap_invoices.csv`.
- **Vendas** (`vendas`): `lib/services/sales.ts` guarda a transcrição (VTT ou TXT) por org, calcula as métricas em código e pede ao modelo só os rótulos (SPIN por pergunta, MEDDPICC 0–2, próximo passo com data). Rubrica em `plugin/skills/sales-call-audit/references/rubrics.md`; casos rotulados em `shared/cases/sales_calls/`.

Para criar um pack, siga `.claude/skills/add-audit-pack/SKILL.md`.
