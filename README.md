# Forward Deployed Engineer — Project-Based Learning Kit

> **Forward 2.0 (em construção):** este repositório também abriga o **Forward**, uma plataforma de agentes FDE auditores. Onde está cada parte:
>
> - **Regras do projeto:** [`AGENTS.md`](AGENTS.md).
> - **Produto:** [`service/`](service/README.md).
> - **Pesquisa com dados públicos:** [`research/`](research/README.md).
> - **Segurança e criptografia:** [`docs/security/crypto-inventory.md`](docs/security/crypto-inventory.md).
> - **Plugin Claude:** [`plugin/`](plugin/). Para instalar, no terminal:
>
>   ```
>   claude plugin marketplace add rnallin/FDE
>   claude plugin install forward@forward
>   ```

A hands-on, polyglot learning kit for anyone who wants to think and build like a Forward Deployed Engineer (FDE). It pairs a written playbook with two small, runnable experiments so you can learn by doing rather than by reading alone.

> **What is an FDE?** Forward Deployed Engineers embed directly with customers, own outcomes end-to-end, and ship production solutions that solve real business problems — often with AI, automation, and a lot of judgment about where humans must stay in the loop.

## What's inside

- `playbook/` — twelve modules covering the role, the "human API" discovery method, 4-bucket step sorting, agent placement, open vs. closed-source agents, baseline-first pilots, evals, gamification, extra challenges, market research on becoming an FDE, the evals discipline, and the enterprise tier (identity, PII, durability, chaos, and ROI proof).
- `shared/cases/` — realistic, synthetic business data used by the playbook and experiments, including a process-mined `quote_process.csv`.
- `shared/skill_files/` — example agent skill files (`.SKILL.md`) — the cheapest path to agentic workflows at an SMB.
- `reports/` — `template_audit.md`, the audit-report structure an FDE delivers to a client (and your best portfolio piece).
- `experiments/python/supply_chain_automation/` — a deterministic + LLM-augmented Python pipeline that routes supply-chain orders by urgency.
- `experiments/python/process_mining/` — a process-mining tool that turns `quote_process.csv` into audit numbers: real steps, loop edges, 4-bucket distribution, straight-through rate.
- `experiments/typescript/customer_triage_agent/` — a Cloudflare Workers agent that classifies tickets with a confidence score, rolls back to a human when it has no signal, asks for approval via a simulated Slack flow, and scores itself with an eval harness.
- `dashboard/` — a static HTML/JS progress dashboard to track XP, badges, and levels.
- `assets/diagrams/` — Mermaid diagrams exported as SVG and PNG for presentations.
- `Makefile` — one command to run all tests and checks.

Each playbook module includes:

- 🧠 An infographic or workflow diagram (Mermaid).
- 🎨 A design-system view of the workflow.
- 📊 A worked example with data from `shared/cases/`.
- 🏆 A gamified quest with XP and a badge.

## How to use this kit

1. Read the playbook in order, starting with `playbook/00_what_is_fde.md`.
2. Complete the quest at the end of each module to earn XP and badges.
3. Use the worked examples with data before running the matching experiment.
4. Extend the experiments: swap the mock LLM for a real model, change the business case CSV, or add a new approval rule.
5. Track your progress in `playbook/07_gamification.md` or open `dashboard/index.html` in a browser.
6. Try the extra challenges in `playbook/08_extra_challenges.md` for up to 1,650 more XP — Phase 2 enterprise-grades the triage agent (permissions, PII, durable approvals, chaos, ROI attribution).
7. When you want the career map — pay benchmarks, what employers screen for, and how to turn this kit into a portfolio — read `playbook/09_market_research.md`. For the fifteen enterprise-grade builds that close legacy deals, read `playbook/11_enterprise_tier.md`.

## Quick start

```bash
make setup     # install Python and Node dependencies
make test      # run the full verification suite
make diagrams  # export Mermaid diagrams to SVG and PNG in assets/diagrams/
```

Each experiment also has its own README with local-only instructions.

## Design philosophy

- **No API keys required by default.** The Python experiment ships with a `MockLLM` and the TypeScript agent ships with a deterministic keyword classifier. Real LLM integrations are optional and clearly marked.
- **Business cases first.** Both experiments read from `shared/cases/` so the playbook can be studied without running code, and the code can be studied without reading the whole book.
- **Production-shaped, not production-sized.** The projects are intentionally small, but they include tests, type checks, linting, and safe-by-default approval gates.
- **Gamified and visual.** Every module has a quest, a badge, and a diagram so concepts stick.
