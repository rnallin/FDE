---
name: security-checklist
description: Checklist de segurança do Forward para revisar antes de concluir ou fazer merge de mudanças em auth, sessões, API keys, RBAC, conectores, servidor MCP, rotas de API, harness ou agentes, prompts, uploads, dados de cliente, migrações ou dependências. Use sempre que uma mudança tocar `service/lib/governance/`, `service/lib/connectors/`, `service/app/api/`, `service/lib/mcp.ts`, `service/lib/agent/`, `service/lib/db/schema.ts` ou `plugin/`, ou quando pedirem uma revisão de segurança, threat model ou conformidade com a LGPD.
---

# Checklist de segurança

O Forward pede acesso a sistemas financeiros e comerciais de empresas. Um vazamento entre tenants ou uma escrita não aprovada acaba com o negócio. Aplique os itens relevantes à mudança e registre os resultados no PR ou na resposta.

## Isolamento e acesso

- [ ] Toda query de dados de cliente filtra por `org_id` e passa por `scoped()` (`service/lib/governance/rbac.ts`).
- [ ] Toda ação nova checa a permissão RBAC certa (`owner > admin > operator > viewer`), em página, REST, MCP e nó do harness.
- [ ] Existe um teste que tenta o acesso cruzado (org A lendo dados da org B) e falha.
- [ ] Rotas novas em `service/app/api/` autenticam (sessão ou API key via `getApiActor`). Endpoints de cron exigem `CRON_SECRET`.

## Escrita e aprovação

- [ ] Nenhuma escrita em sistema externo sem passar por política e approval gate (`policy.ts`, `approvals.ts`).
- [ ] Decisões de aprovação **não** estão expostas via MCP, API key ou agente.
- [ ] Tools novas declaram `kind` corretamente (`read` ou `write`).

## Segredos

- [ ] Nada de segredo em código, fixture, log, mensagem de erro, prompt ou relatório.
- [ ] Credenciais de conector criptografadas por `encrypt()` (`crypto.ts`). Coluna cifrada nova entra também em `rotation.ts`.
- [ ] API keys guardadas só como hash (sha256) e mostradas uma única vez.
- [ ] Variáveis novas documentadas em `.env.example`, sem valores.

## Criptografia e conexões

- [ ] Nenhum algoritmo escolhido fora de `service/lib/governance/crypto.ts`.
- [ ] Conexão com sistema de cliente só por `secureFetch`, `assertSecureUrl` ou `postgresTls` (`tls.ts`). Nada de `rejectUnauthorized: false`.
- [ ] Nome de sistema em grafo, prompt ou relatório vem de `endpointLabel`, nunca da URL de conexão.
- [ ] Fornecedor novo entra em `crypto-inventory.ts` e em `docs/security/crypto-inventory.md`, e `npm run crypto:check` passa.

## Modelos e agentes

- [ ] Todo texto enviado a um provedor passa pela redação de PII (`pii.ts`), incluindo o modo mock.
- [ ] Conteúdo externo (documentos, transcrições, respostas de conector) passa por `detectInjection` e é tratado como dado, delimitado no prompt.
- [ ] Saída de modelo validada por zod antes de virar ação. Números críticos calculados por código.
- [ ] Uso registrado em `usage_events` e budgets respeitados (contra loops de custo).

## Entrada e dependências

- [ ] Todo input externo (body, query, upload, args de tool MCP) validado com zod. Uploads com limite de tamanho e tipo.
- [ ] Sem SQL concatenado: use Drizzle ou parâmetros.
- [ ] Dependências novas justificadas, fixadas e sem vulnerabilidade conhecida (`npm audit`).

## Dados e LGPD

- [ ] Coleta mínima: amostras pequenas, sem colunas sensíveis desnecessárias.
- [ ] Dados de clientes em `sa-east-1`. Retenção definida. Exclusão possível por organização.
- [ ] Relatórios e logs sem PII (papéis e agregados).

## Plugin

- [ ] `plugin/.mcp.json` usa variável de ambiente para a API key (`${FORWARD_API_KEY}`), nunca um valor.
- [ ] Skills e agentes não instruem ações de escrita sem aprovação humana.
- [ ] `claude plugin validate ./plugin --strict` passa.

## Como concluir

Para mudanças em governança, auth, conectores ou MCP, rode também o subagente `security-reviewer` sobre o diff e a skill `security-review`. Liste os achados e as correções. Se algum item não se aplica, diga isso.
