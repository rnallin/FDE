# TypeScript Customer-Triage Agent

A Cloudflare Workers agent that classifies incoming support tickets, routes them to the right queue, and records decisions in a D1 database when configured.

## What it demonstrates

- Deterministic keyword classification with confidence-based routing.
- Human-in-the-loop approval for high-priority billing and technical issues.
- Optional persistence to Cloudflare D1.
- Production-shaped defaults: validation, typed inputs, and tests without API keys.

## Workflow

```mermaid
flowchart LR
    A[POST /classify with ticket] --> B{Valid payload?}
    B -->|no| C[Return 400]
    B -->|yes| D[Keyword classifier]
    D --> E[Priority + route]
    E --> F{High-priority billing or technical?}
    F -->|yes| G[Route: senior_approval]
    F -->|no| H[Route: urgent / standard / general queue]
    H --> I[Optionally persist to D1]
```

## Setup

```bash
cd experiments/typescript/customer_triage_agent
npm install
```

## Run locally

```bash
npm run dev
```

The worker listens on `http://localhost:8787` by default. Send a test request:

```bash
curl -X POST http://localhost:8787/classify \
  -H "Content-Type: application/json" \
  -d '{"ticket_id":"T5","channel":"email","subject":"Cannot log in","body":"I reset my password and now I cannot log in."}'
```

## Test

```bash
npm test
npm run typecheck
```

## D1 setup (optional)

The worker will classify and route tickets without D1. To persist decisions:

1. Create a D1 database:
   ```bash
   npx wrangler d1 create customer_triage
   ```
2. Copy the `database_id` into `wrangler.jsonc`.
3. Apply the schema:
   ```bash
   npx wrangler d1 execute customer_triage --local --file=src/db/schema.sql
   ```
4. Run `npm run dev` again.

## Extend

- Add new keywords to `src/classifier.ts`.
- Swap the keyword classifier for Workers AI or an external LLM.
- Add an approval API endpoint that a human can call to confirm or reject a route.
