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

The market data below is compiled from public job postings, Levels.fyi data, salary surveys (135–1,250 postings), and Alexey Grigorev's scrape of **4,894 AI engineer job descriptions** across six months in 2026 — the only public dataset that answers "what do AI engineers do" with numbers instead of opinion.

## The dataset: four jobs under one title

"AI engineer" covers at least four different jobs. Clustering the postings by skill signature:

| Path | Share of market | Core skills | Vibe check |
|------|-----------------|-------------|------------|
| **LLM Application** | ~25.6% (RAG cluster) + 16.9% (agents) | RAG 90%, vector DBs 71%, LangChain 64%, LangGraph rising 37.7→48.5% | You ship a service, not a notebook |
| **AI Platform** | ~24.5% | AWS 40%, Docker 35%, K8s 29%, CI/CD rising | Gateway, quotas, cost attribution — not CUDA |
| **ML / Model** | ~1.9% and falling | PyTorch, QLoRA, RLHF (halved) | Late-stage companies only |
| **Forward-Deployed / AI Product** | **fastest growing: 28→118 listings, 4.2x** (market: 2.3x) | Python 91%, prompt eng 55%, RAG 52%, agents 42% | Customer-facing 91%, **zero junior** |

Use-case trends in the same dataset (Feb → Jun 2026):

- **Rising:** automating manual workflows 62.2→72.9% · internal enterprise ops (risk, compliance, claims) 50.6→64.2% · retrieval 39.4→49.4% · agentic 48.5→55.3%
- **Falling:** personalization 18→8.6% · customer Q&A chatbots 40.1→32.4% · research/experimentation 43.1→30.1%

**The chatbot era is over.** Companies want a system that finishes a process end-to-end, inside the business, against their own data, with nobody watching. That is exactly the FDE path — and exactly what this kit trains. Note the adjacency though: **52% of FDE postings mention RAG**, so Path-1 skills (retrieval, context) are worth learning — see `resources.md`.

Other data points: traditional ML is 1.9% of postings; SQL is the fastest-rising skill (9.8→34.8%); 93.1% of AI-first roles need skills *beyond* generative AI; self-hosting models is only 2.5% of jobs — API integration is 62.4%.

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

## � Skipping the junior tier

Junior postings are **1.0% of the AI-engineer market** — there is effectively no junior tier to enter. What replaces it is *proof*. Four proven routes:

1. **Publish one error analysis.** Run 50–100 real traces through any LLM system, hand-label every failure, publish the taxonomy with a before/after number. (Module 10 teaches the method; `../reports/template_error_analysis.md` is the structure.) Hamel Husain calls error analysis the highest-ROI activity in AI development.
2. **Get paid to do it at volume.** Frontier labs outsource eval authoring and RL-environment design: Mercor pays $40–$200/hr, Surge posts $250k coding-evaluation roles applied to with a take-home. Paid reps, not careers — what you keep is a line saying you wrote evals for a frontier model.
3. **Red-team.** Gray Swan's arena has paid out $500k+ and made 100+ private placements — the only route with published conversion.
4. **One merged PR in the right repo.** LangChain/LlamaIndex/promptfoo have zero curated first issues; vLLM has 40+, OpenHands has 40. Algora bounties ($500–$3,500) double as trial hiring.

## �🗺️ From this kit to a job offer

1. **Finish the core path** (Modules 00–06) — that gives you the vocabulary employers test for.
2. **Build the portfolio**: the three experiments + one project you found yourself (your own "first FDE week"). For enterprise-facing proof, the fifteen-build map in `11_enterprise_tier.md` doubles as a portfolio checklist — each Phase 2 challenge is a talking point in a security review.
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
- `playbook/11_enterprise_tier.md` — the fifteen enterprise builds and which ones this kit already covers.
