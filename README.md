# Forward Deployed Engineer — Project-Based Learning Kit

A hands-on, polyglot learning kit for anyone who wants to think and build like a Forward Deployed Engineer (FDE). It pairs a written playbook with two small, runnable experiments so you can learn by doing rather than by reading alone.

> **What is an FDE?** Forward Deployed Engineers embed directly with customers, own outcomes end-to-end, and ship production solutions that solve real business problems — often with AI, automation, and a lot of judgment about where humans must stay in the loop.

## What's inside

- `playbook/` — seven short modules that cover the role, how to find automation opportunities, where agents belong, open vs. closed-source agents, Muse/GrokBot/Dots, and how to run a first pilot.
- `shared/cases/` — realistic, synthetic business data and case write-ups used by both experiments.
- `experiments/python/supply_chain_automation/` — a deterministic + LLM-augmented Python pipeline that routes supply-chain orders by urgency.
- `experiments/typescript/customer_triage_agent/` — a Cloudflare Workers agent that classifies and routes support tickets with a human-in-the-loop approval step.
- `Makefile` — one command to run all tests and checks.

## How to use this kit

1. Read the playbook in order, starting with `playbook/00_what_is_fde.md`.
2. After each module, run the matching experiment or exercise.
3. Extend the experiments: swap the mock LLM for a real model, change the business case CSV, or add a new approval rule.

## Quick start

```bash
make setup   # install Python and Node dependencies
make test    # run the full verification suite
```

Each experiment also has its own README with local-only instructions.

## Design philosophy

- **No API keys required by default.** The Python experiment ships with a `MockLLM` and the TypeScript agent ships with a deterministic keyword classifier. Real LLM integrations are optional and clearly marked.
- **Business cases first.** Both experiments read from `shared/cases/` so the playbook can be studied without running code, and the code can be studied without reading the whole book.
- **Production-shaped, not production-sized.** The projects are intentionally small, but they include tests, type checks, linting, and safe-by-default approval gates.
