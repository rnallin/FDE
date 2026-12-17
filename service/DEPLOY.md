# Deploy — Forward

Stack recomendada: **Vercel** (app) + **Supabase** (Postgres) + Vercel Cron. PGlite é só para dev/teste — o filesystem serverless é efêmero.

## 1. Supabase

1. Crie um projeto na região **São Paulo (`sa-east-1`)**.
2. Em *Connect → Transaction pooler*, copie a connection string (porta **6543**):
   `postgres://postgres.<ref>:<senha>@aws-0-sa-east-1.pooler.supabase.com:6543/postgres`
3. O pooler (PgBouncer) não suporta prepared statements — o client já desliga `prepare` automaticamente quando a URL contém `pooler.supabase.com` ou `pgbouncer=true`.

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
| `DATABASE_URL` | sim | connection string do pooler Supabase |
| `BETTER_AUTH_SECRET` | sim | assinatura de sessões |
| `BETTER_AUTH_URL` | sim | URL de produção (ex: `https://app.seudominio.com`) |
| `ENCRYPTION_KEY` | sim | AES-256-GCM das credenciais de conectores |
| `ANTHROPIC_API_KEY` | não | sem ela (e sem OpenAI) roda em modo mock |
| `OPENAI_API_KEY` | não | alternativa de provider |
| `MODEL_REASON` / `MODEL_CLASSIFY` | não | override dos model ids |
| `CRON_SECRET` | sim | Bearer exigido por `/api/cron/expire-approvals` |
| `BLOB_READ_WRITE_TOKEN` | não | Vercel Blob (uploads futuros) |

4. `vercel.json` já declara o cron horário `GET /api/cron/expire-approvals` — a Vercel envia `Authorization: Bearer ${CRON_SECRET}` automaticamente.
5. Deploy → configure o domínio customizado e ajuste `BETTER_AUTH_URL`.

## 4. Seed demo (opcional)

```bash
DATABASE_URL="postgres://…pooler…" npm run db:seed
```

Cria `demo@forward.dev` / `forward-demo-123`, org "Acme Distribuidora", conector demo e briefing.

## 5. Notas operacionais

- **Duração de função**: rotas que rodam o loop usam `maxDuration = 300`. Em planos com limite menor, aprove a decisão e deixe o run retomar via cron/UI.
- **Migrations**: rodam no build (`db:migrate`). Para aplicar manualmente: `DATABASE_URL=… npm run db:migrate`.
- **Cron**: `vercel.json` → `0 * * * *` expira aprovações vencidas e retoma runs afetados (vai para `improve`/`manual_review`).

## Alternativa: Cloudflare Workers

Via **OpenNext** (`@opennextjs/cloudflare`) + **Hyperdrive** para o Postgres (ou Supabase direto). O que muda: PGlite não roda em Workers (use `DATABASE_URL` sempre); o servidor MCP usa o transport web-standard (já compatível); cron vira Cron Trigger do Workers. O restante (Drizzle, better-auth, SDK MCP) é runtime-agnostic.

## Checklist pré-produção (antes de dados reais de clientes)

Mapeado à Fase 2 do roadmap: rotacionar todos os segredos; chaves de modelo reais + DPA do provider; SSO SAML/OIDC; RLS no Postgres; rate limiting; backups e retenção (LGPD: DPA, região de dados); pentest; workflows duráveis (Temporal/Inngest); trilha SOC 2.
