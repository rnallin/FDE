---
name: add-connector
description: Como adicionar um conector novo ao Forward (`service/lib/connectors/`): ERP, CRM, banco, planilha, API REST ou servidor MCP de um cliente. Cobre a interface `Connector` (snapshot, listTools, callTool), o registro, a config criptografada, o modo read-only, as ferramentas de leitura e escrita e os testes. Use sempre que a tarefa for integrar um sistema novo (Omie, TOTVS, Conta Azul, HubSpot, Salesforce, Gong, Fireflies, Google Sheets…) ou mudar como o Forward lê ou escreve num sistema externo.
---

# Adicionar um conector ao Forward

Um conector é a fronteira entre o Forward e o sistema do cliente. Por isso é a parte que mais precisa de cuidado: ele lê dados sensíveis e, no limite, escreve em sistemas reais.

## Contrato

O contrato está em `service/lib/connectors/types.ts`:

- `snapshot()` devolve um `ConnectorSnapshot`:
  - `systems`;
  - `processes` (com `steps`, `minutes`, `loopsBackTo`, `bucket`);
  - `datasets` (colunas, `rowCount`, `sample`);
  - `roles`.

  É o que o harness usa em `discover` e `map`.
- `listTools()` devolve uma `ToolDef[]`. Cada tool declara `kind: "read" | "write"` e um `inputSchema` zod.
- `callTool(name, args)` valida `args` com o schema antes de qualquer chamada externa.

## Passo a passo

1. **Implemente** em `service/lib/connectors/<tipo>.ts` uma função `create<Tipo>Connector(id, config, mode)`. Use `csv.ts` (arquivo), `postgres.ts` (banco read-only) e `openapi.ts` (REST) como modelos.
2. **Registre:**
   - adicione o `case` em `loadConnector` (`service/lib/connectors/registry.ts`);
   - adicione o tipo no enum do schema (`service/lib/db/schema.ts`, tabela `connectors`);
   - rode `npm run db:generate` para criar a migração.
3. **Config e segredos:**
   - a config vai **criptografada** em `connectors.config_encrypted` (`service/lib/governance/crypto.ts`);
   - nunca logue a config, tokens ou URLs com credencial;
   - para SaaS, prefira OAuth com escopos mínimos a usuário e senha.
4. **Read-only por padrão:**
   - tools `write` só são expostas quando `mode === "write"`;
   - mesmo assim, toda escrita passa pelo approval gate e pelas políticas (`service/lib/governance/policy.ts`, `approvals.ts`);
   - em banco, use um usuário de banco só com SELECT.
5. **Dados de volta são dados, não instruções:** texto livre vindo do sistema (descrições, e-mails, transcrições) passa por `detectInjection` (`service/lib/governance/injection.ts`) antes de chegar a um prompt.
6. **PII:**
   - amostras (`sample`) devem ser pequenas;
   - o model port já redige PII, mas não traga colunas sensíveis que o diagnóstico não precisa.
7. **UI:** adicione o formulário em `service/app/(console)/app/connectors/connector-forms.tsx` e a ação no serviço `service/lib/services/connectors.ts`.
8. **Testes** em `service/tests/connectors.test.ts`:
   - o snapshot tem o formato esperado;
   - `callTool` rejeita args inválidos;
   - tools `write` não aparecem em modo read;
   - erros externos viram mensagens sem segredo.

   Use fixtures locais, sem rede.

## Pronto quando

- `npm run typecheck && npm run lint && npm test` passam.
- O checklist `security-checklist` foi aplicado (conector sempre toca segredos e dados de cliente).
- O README do service está atualizado, na lista de conectores.
