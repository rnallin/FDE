# Deploy — Forward

Stack recomendada: **Vercel** (app) + **Supabase** (Postgres) + Vercel Cron. PGlite é só para dev/teste — o filesystem serverless é efêmero.

## 1. Supabase

1. Crie um projeto na região **São Paulo (`sa-east-1`)**.
2. Em *Connect → Transaction pooler*, copie a connection string (porta **6543**):
   `postgres://postgres.<ref>:<senha>@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`
3. O pooler (PgBouncer) não suporta prepared statements — o client já desliga `prepare` automaticamente quando a URL contém `pooler.supabase.com` ou `pgbouncer=true`.

4. Em *Database Settings → SSL Configuration*:
   - ligue **Enforce SSL on incoming connections**;
   - baixe o certificado e guarde o conteúdo em `DATABASE_CA_CERT`. Sem ele, o Forward não conecta: o Supabase assina com uma autoridade própria, e o certificado é sempre conferido.
5. Se o seu plano da Vercel tiver IP de saída fixo, restrinja o acesso ao banco a ele em *Network Restrictions*. O Supabase ainda não aceita a troca de chaves pós-quântica, e essa é a forma de reduzir a exposição. Detalhes em `docs/security/crypto-inventory.md`.

## 2. Segredos

```bash
openssl rand -base64 32   # BETTER_AUTH_SECRET
openssl rand -base64 32   # ENCRYPTION_KEY
openssl rand -base64 24   # CRON_SECRET
```

## 3. Vercel

1. Importe o repositório com **Root Directory = `service`**.
2. **Build Command**: `npm run db:migrate && npm run build`
3. Variáveis de ambiente:

| Variável | Obrigatória | Função |
|---|---|---|
| `DATABASE_URL` | sim | connection string do pooler Supabase. Sem ela, o app não inicia em produção |
| `DATABASE_CA_CERT` | sim, com Supabase | certificado (PEM) que assina o do banco |
| `BETTER_AUTH_SECRET` | sim | assinatura de sessões, com 32 caracteres ou mais (vale também para `BETTER_AUTH_SECRETS`) |
| `BETTER_AUTH_URL` | sim | URL de produção, sempre `https://` (ex: `https://app.seudominio.com`) |
| `ENCRYPTION_KEY` | sim | cifra das credenciais de conectores |
| `ENCRYPTION_KEYS` / `ENCRYPTION_ALGORITHM` | não | troca da chave ou do algoritmo, sem mudar código (passo a passo em `docs/security/crypto-inventory.md`) |
| `ANTHROPIC_API_KEY` | não | sem ela (e sem OpenAI) roda em modo mock |
| `OPENAI_API_KEY` | não | alternativa de provider |
| `MODEL_REASON` / `MODEL_CLASSIFY` | não | override dos model ids |
| `CRON_SECRET` | sim | Bearer exigido por `/api/cron/tick` |
| `LLM_MONTHLY_CAP_USD` | não | teto mensal de LLM por organização quando a chave é da plataforma (padrão: 20) |
| `LLM_PLATFORM_TOTAL_USD` | não | teto mensal de LLM somando todas as organizações, porque o cadastro é aberto (padrão: 200) |
| `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY` | não | monitoramento de hora em hora; sem elas, só o cron diário |
| `BLOB_READ_WRITE_TOKEN` | não | Vercel Blob (uploads futuros) |

4. `vercel.json` já declara o cron diário `GET /api/cron/tick` (09:00 UTC, 06:00 em Brasília). A Vercel envia `Authorization: Bearer ${CRON_SECRET}` automaticamente. O plano Hobby só aceita crons diários: com uma expressão mais frequente, o deploy falha.
5. **Antes de divulgar o cadastro**, ligue a verificação de e-mail. Ela depende de um provedor de envio, que ainda não foi escolhido. Sem ela, alguém pode criar várias contas e gastar o teto de `LLM_PLATFORM_TOTAL_USD`. O seu gasto continua limitado, mas as empresas sem chave própria ficam sem IA até o mês virar. O log avisa quando o gasto passa de 80% do teto.
6. Deploy → configure o domínio customizado e ajuste `BETTER_AUTH_URL`.

## 4. Seed demo (opcional)

```bash
DATABASE_URL="postgres://…pooler…" npm run db:seed
```

Cria `demo@forward.dev` / `forward-demo-123`, org "Acme Distribuidora", conector demo e briefing.

## 5. Notas operacionais

- **Duração de função**: rotas que rodam o loop usam `maxDuration = 300`. Em planos com limite menor, aprove a decisão e deixe o run retomar via cron/UI.
- **Migrations**: rodam no build (`db:migrate`). Para aplicar manualmente: `DATABASE_URL=… npm run db:migrate`.
- **Segundo plano**: o cron diário e o Inngest chamam as mesmas funções (`lib/monitoring/jobs.ts`): expirar aprovações, retomar runs decididos, encerrar runs mortos, medir KPIs, iniciar a reauditoria agendada e avisar no Slack. Os dois podem ficar ligados juntos.
- **Inngest** (opcional, de hora em hora): crie a conta em inngest.com, instale a integração da Vercel ou defina as duas chaves, e sincronize o app em `https://<domínio>/api/inngest`. Sem a chave de assinatura, a rota responde 404. O Inngest guarda eventos e resultados **nos EUA**, então só passam ids, status e contagens; um teste garante isso. Ao criar um job, devolva só esse tipo de dado.

- **Criptografia**: depois do primeiro deploy, rode `npm run crypto:check`. Repita a cada trimestre e ao incluir um fornecedor.

## Alternativa: Cloudflare Workers

Via **OpenNext** (`@opennextjs/cloudflare`) + **Hyperdrive** para o Postgres (ou Supabase direto). O que muda: PGlite não roda em Workers (use `DATABASE_URL` sempre); o servidor MCP usa o transport web-standard (já compatível); cron vira Cron Trigger do Workers. O mínimo de TLS 1.3 é imposto pelo Node.js (`lib/governance/tls.ts`): no Workers, confirme a versão usada nas conexões de saída antes de publicar. O restante (Drizzle, better-auth, SDK MCP) é runtime-agnostic.

## Checklist pré-produção (antes de dados reais de clientes)

Mapeado à Fase 2 do roadmap: rotacionar todos os segredos; chaves de modelo reais + DPA do provider; SSO SAML/OIDC; RLS no Postgres; rate limiting; backups e retenção (LGPD: DPA, região de dados); pentest; trilha SOC 2.
