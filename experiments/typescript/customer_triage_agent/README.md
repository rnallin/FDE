# TypeScript Customer Triage Agent

A Cloudflare Workers agent that classifies inbound support tickets, routes them, rolls back to a human when it has no signal, and asks for approval on high-risk cases — the exact safe-by-default shape real FDE agent deployments use.

## What it demonstrates

- A Workers-style HTTP agent (deployable to Cloudflare for free).
- Keyword classifier with a **confidence score** — no signal means `manual_review`, not a guess (the "rollback" pattern).
- **Eval harness** (`src/eval.ts` + `tests/eval.test.ts`): scores the classifier against labeled tickets in `shared/cases/tickets.csv`. This is the "Evals" step in Audit → Build → **Evals** → Deploy.
- **Slack approval flow** (`src/slack.ts`): pending approvals post to Slack (console client locally, webhook in prod); `POST /approve` records the human's decision.
- Optional Cloudflare D1 persistence — deploy-ready, not just local.

## Workflow

```mermaid
flowchart LR
    A[POST /classify] --> B[Keyword classifier]
    B --> C{Confidence?}
    C -- "none" --> D[manual_review]
    C -- "ok" --> E{High risk?}
    E -- "yes" --> F[Slack approval request]
    F --> G[POST /approve]
    E -- "no" --> H[route to queue]
    D --> F
    subgraph Evals
      I[tickets.csv ground truth] --> J[runEval]
      J --> K[accuracy report]
    end
```

## Setup

```bash
cd experiments/typescript/customer_triage_agent
npm install
```

## Test

```bash
npm test          # all tests (classifier + worker + approval + eval)
npm run eval      # just the eval harness report
npm run typecheck # tsc --noEmit
```

## Deploy (optional)

Requires a Cloudflare account:

```bash
wrangler login
wrangler d1 create fde_tickets
wrangler d1 execute fde_tickets --file src/db/schema.sql
wrangler deploy
```

## API

- `POST /classify` — `{ticket_id, channel, subject, body}` → classification + `confidence`, `rolled_back`, `approval_status`.
- `POST /approve` — `{ticket_id, decision: "approve"|"reject"}` → resolves a pending approval.

## Extend

- Swap the keyword classifier for an LLM call — then use `runEval` to compare the two implementations on the same ground truth.
- Add a real D1 update to `/approve` so decisions persist.
- Try `SLACK_WEBHOOK_URL` against a real incoming webhook.
