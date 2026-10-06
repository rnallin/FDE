# 09 — Market Research: Becoming an FDE

## 🧠 Infographic

```mermaid
flowchart LR
    subgraph Market
      A["OpenAI, Anthropic, Scale, Cohere,<br/>Sierra, Cursor, ElevenLabs..."] --> B["FDE demand: the hottest<br/>role in applied AI"]
    end
    B --> C["Median base ~$190K"]
    B --> D["Frontier labs TC $350K–$550K"]
    B --> E["Principal FDEs $1M+"]
    subgraph The catch
      C --> F["Up to 50% travel"]
      D --> F
    end
```

The market data below is compiled from public job postings, Levels.fyi data, and salary surveys (135–1,250 postings analyzed across sources). Numbers vary — treat them as benchmarks, not guarantees.

## What the job actually is

Three parts — the same framework Varick Agents publishes:

| Phase | What you do | What this kit teaches |
|---|---|---|
| **Audit** | Collect context: interviews, emails, spreadsheets, SOPs, systems, approvals, exception paths. Trace bottlenecks and judgment points. Produce the *operating map*. | Module 01 — human API, systems of record, 4-bucket sort |
| **Build** | Write code into a codebase you've never seen. Build over existing data layers, not migrations. | `supply_chain_automation`, `process_mining`, `customer_triage_agent` |
| **Evals** | Prove it works. Pass rates (e.g., "41/50 runs"), failure categories, regression tests. | `src/eval.ts`, eval tests |
| **Deploy** | Sandbox first, smallest useful action, increase autonomy gradually. | Approval gates, `rolled_back`, skill files |
| **Observe → Improve** | Baseline vs. after. 3- and 6-month reviews. | Module 05, `process_mining` metrics |

The loop: **Audit → Build → Evals → Deploy → Observe → Improve.**

## 💰 Compensation benchmarks (2025–2026 postings)

| Tier | Companies | Base range | Total comp (est.) |
|---|---|---|---|
| Frontier labs | OpenAI, Anthropic | $153K–$365K | $350K–$550K |
| Applied-AI startups | Scale AI, Sierra, Cohere, Perplexity | $140K–$405K | $200K–$400K+ |
| Classic FDE | Palantir FDSE | $135K–$200K | $155K–$295K |
| Enterprise | Salesforce, Microsoft, IBM | $89K–$317K | varies |

Key patterns:

- **Median US base ≈ $190K** (typical posted range $152K–$230K).
- Equity is 55–70% of comp at frontier labs; only ~18% of all postings mention it — read the fine print.
- **Travel is real**: OpenAI posts "up to 50%", Anthropic "25–50%", Cohere "20–40%".
- Only ~15% of postings disclose pay — most negotiate.

## 🎯 What employers actually screen for

From Palantir, OpenAI, Scale AI, and Anthropic postings:

1. **Strong coding** in Python, TypeScript, or similar — you will write production code on day one.
2. **End-to-end ownership** — "like a startup CTO": architecture, data pipelines, AI workflows, exec conversations, sometimes in the same day.
3. **Domain curiosity** — logistics, healthcare, finance experience is listed as a plus.
4. **Understanding how technical decisions impact the user** — the human API skill from Module 01.
5. **AI agent experience** — postings now explicitly list "familiarity with AI agents" and LLM workflows.
6. **High IQ + high EQ** — Varick's phrase: technical enough to be top 1%, personable enough to extract tacit knowledge from a CFO.

## 📈 The meta-trend: FDEs building FDE tooling

Varick built an internal "AI FDE agent" that ingests meeting notes and Slack threads into a Postgres dependency graph — they even post-trained an open model to extract context. Three stages:

1. **Engagement agent** — answers questions over project documentation.
2. **Workflow agent** — shadows the FDE inside the platform.
3. **Autonomous agent** — handles client change requests without an FDE.

The lesson for your career: the best FDEs automate *their own* work. Keep a personal toolkit — scripts, skill files, eval harnesses — and it compounds across engagements.

## 🗺️ From this kit to a job offer

1. **Finish the core path** (Modules 00–06) — that gives you the vocabulary employers test for.
2. **Build the portfolio**: the three experiments + one project you found yourself (your own "first FDE week").
3. **Publish your audit**: write up a real process you mapped — steps, loops, buckets, baselines — like a case study. A written audit is rarer than a GitHub repo and closer to the real job. Use `../reports/template_audit.md` as the structure.
4. **Show the evals**: "my classifier scores 100% category / 90% priority on labeled data, with these failure modes" is an FDE answer, not a SWE answer.
5. **Practice the pitch**: explain your quote-process findings to a non-technical friend in 3 minutes with dollar signs in it. That's the interview.

## ✅ Quest

- [ ] Pick a company hiring FDEs (Palantir, OpenAI, Anthropic, Scale, Sierra, Cohere).
- [ ] Read 3 of their postings. Map each requirement to a module or experiment in this kit.
- [ ] Write your "case study" for one experiment: problem, baseline, what you built, eval results, business impact.
- [ ] **Deliverable:** a one-page README-style case study — or a filled-in `../reports/template_audit.md` — you could attach to an application.

**XP**: 150 | **Badge**: 🧭 Market Navigator

## 🔗 Connections

- `playbook/00_what_is_fde.md` — the role, the three-people-in-one stack.
- `playbook/05_putting_it_into_practice.md` — the engagement timeline these benchmarks assume.
- `playbook/08_extra_challenges.md` — portfolio pieces beyond the core path.
