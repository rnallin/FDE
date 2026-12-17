# FDE Learning Playbook

A self-paced, gamified playbook for learning the Forward Deployed Engineer mindset through business cases, infographics, design-system workflows, and hands-on experiments.

## How to use this playbook

1. Read each module in order.
2. Complete the **Quest** at the end of each module to earn XP and badges.
3. Use the worked examples with data from `../shared/cases/`.
4. Run the matching experiment after the business-case modules.
5. Track your progress in `07_gamification.md`.

## Syllabus

| Module | Topic | XP | Badge |
|--------|-------|----|-------|
| 00 | [What is a Forward Deployed Engineer?](00_what_is_fde.md) | 100 | 🎯 Customer Ambassador |
| 01 | [How to Find the Work Worth Automating](01_find_work_worth_automating.md) | 150 | 🔍 Glue Hunter |
| 02 | [Where Agents Belong](02_where_agents_belong.md) | 150 | 🛡️ Gatekeeper |
| 03 | [Open Source vs. Closed Source](03_open_vs_closed_source.md) | 150 | ⚖️ Architect |
| 04 | [Where Muse, GrokBot, and Dots Fit](04_muse_grokbot_dots.md) | 150 | 🧭 Agent Scout |
| 05 | [How to Start Putting This Into Practice](05_putting_it_into_practice.md) | 200 | 🚀 Pilot Commander |
| 06 | [Business Cases](06_business_cases.md) | 250 | 🏆 Case Solver |
| 07 | [Gamification Track](07_gamification.md) | — | 🎓 FDE Graduate |
| 08 | [Extra Challenges](08_extra_challenges.md) | 1,650 | 🎖️ FDE Master |
| 09 | [Market Research: Becoming an FDE](09_market_research.md) | 150 | 🧭 Market Navigator |
| 10 | [The Evals Discipline](10_evals_discipline.md) | 150 | 📈 Eval Engineer |
| 11 | [The Enterprise Tier](11_enterprise_tier.md) | 200 | 🏛️ Enterprise Architect |

## How the playbook connects to the experiments

| Module | Exercise location | Experiment |
|--------|-------------------|------------|
| 01 | `../shared/cases/orders.csv` and `../shared/cases/tickets.csv` | — |
| 02 | `../shared/cases/tickets.csv` | — |
| 03 | `06_business_cases.md` | — |
| 04 | `../shared/cases/tickets.csv` | — |
| 05 | `../shared/cases/orders.csv` | — |
| 06 | All cases incl. `../shared/cases/quote_process.csv` | `../experiments/python/supply_chain_automation/`, `../experiments/python/process_mining/`, and `../experiments/typescript/customer_triage_agent/` |
| 08 | `../shared/skill_files/` | Phase 1: challenges 1–7 use `process_mining`, skill files, and the eval harness. Phase 2: challenges 8–13 enterprise-grade the triage agent |
| 09 | `../playbook/09_market_research.md` | Career benchmarks + portfolio path |
| 10 | `../reports/template_error_analysis.md` | Generalizes `../experiments/typescript/customer_triage_agent/src/eval.ts` |
| 11 | `08_extra_challenges.md` Phase 2 | Maps the 15 enterprise builds to the kit; quest produces a gap memo |

Each module contains an infographic, a design-system workflow, a worked example with data, and a gamified quest. The experiments make the abstract ideas concrete.
