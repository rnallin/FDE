# 08 — Extra Challenges

> **Learning objective:** Go deeper by extending the playbook and the experiments with real constraints.
> **Total XP available:** 900 XP

These challenges are harder than the module quests. They are designed to be completed after you finish the main playbook and run the experiments.

---

## 🏅 Challenge 1 — Improve the Supply-Chain Classifier

**Context:** GlobalFlow Logistics now receives **500 orders per day**. The current `MockLLM` classifies ambiguous orders using keywords. Your task is to make the pipeline more accurate without using a paid API.

**Data:** Use `../shared/cases/orders.csv` and add 5 new rows that represent edge cases.

**Tasks:**
1. Add two new signals to `Order` and `pipeline.py`:
   - `supplier_reliability_score` (1–10)
   - `customer_tier` (`bronze`, `silver`, `gold`)
2. Update `_rule_urgency` so a `gold` customer with `supplier_reliability_score < 4` becomes high urgency.
3. Make the `MockLLM` classify based on a combination of `notes` and `customer_tier`.
4. Ensure all tests still pass.

**Deliverable:** A pull-request-style description of the rule changes and at least 3 new test cases.

**XP:** 150 · **Badge:** ⚙️ Pipeline Tinkerer

---

## 🏅 Challenge 2 — Add a Rejection Path to the Triage Agent

**Context:** SaaS Support Co. wants the triage agent to reject malformed tickets instead of crashing. The agent should return a `400` with a clear error message and log the rejection.

**Data:** Use the same `../shared/cases/tickets.csv` plus 3 intentionally bad payloads.

**Tasks:**
1. In `../experiments/typescript/customer_triage_agent/src/index.ts`, add strict validation:
   - `ticket_id` must start with `TIC-`.
   - `subject` must be between 5 and 200 characters.
   - `body` must not be empty.
2. Return a structured error response with a `rejection_reason` field.
3. Add Vitest tests for the three bad payloads.
4. Typecheck and run `npm test`.

**Deliverable:** A short error-handling design doc with the validation rules and test results.

**XP:** 150 · **Badge:** 🚦 Safety Engineer

---

## 🏅 Challenge 3 — Build a Mini-Agent Comparison Report

**Context:** Your customer is asking whether they should use Dots, Grok Bot, or a custom agent for their internal compliance review workflow.

**Data:** Use Case 4 from `06_business_cases.md`.

**Tasks:**
1. Create a scorecard with these dimensions: cost, data privacy, auditability, accuracy, integration effort.
2. Score Dots, Grok Bot, Muse, and a custom Cloudflare Workers agent from 1–5 in each dimension.
3. Write a one-page recommendation memo that picks one option and explains the risks.

**Deliverable:** A Markdown report saved as `reports/challenge-03-agent-comparison.md`.

**XP:** 100 · **Badge:** 📋 Advisor

---

## 🏅 Challenge 4 — Design a Pilot Dashboard

**Context:** You need to show the customer the impact of the supply-chain automation in real time.

**Data:** The output of the Python pipeline: a list of orders with `urgency`, `route`, and `requires_approval`.

**Tasks:**
1. Build a simple HTML dashboard (no framework required) that loads `orders.csv` and the pipeline output.
2. Display:
   - Total orders processed.
   - Number of orders by urgency.
   - Number of orders requiring approval.
   - Average order value by route.
3. Make it runnable by opening `index.html` in a browser.

**Deliverable:** A `dashboard/` folder with `index.html`, `style.css`, and `app.js`.

**XP:** 100 · **Badge:** 📊 Dashboard Builder

---

## 🏅 Challenge 5 — Mine the Quote Process

**Context:** The $5B software company's quote process is in `../shared/cases/quote_process.csv`. Management believes it is 7 steps; the data says 20 steps with 7 loops.

**Data:** `../shared/cases/quote_process.csv`

**Tasks:**
1. Load the CSV and list every step that `loops_back_to` another step. How many total loops are there?
2. For each step, confirm or correct the `bucket` label. Which steps would you mark `delete`?
3. Calculate the total `typical_time_minutes` spent in `human` steps vs `agent` steps.
4. Write a one-paragraph summary for a CRO: what the real process looks like, the 3 biggest wastes, and the first 3 changes you would deploy.

**Deliverable:** A report saved as `reports/challenge-05-quote-process.md` with your bucket labels and calculations.

**XP:** 150 · **Badge:** 🕵️ Process Miner

---

## 🏅 Challenge 6 — Write Your Own Skill File

**Context:** SMBs often start with skill files, not custom platforms. A skill file is the cheapest way to get agentic behavior from an existing agent.

**Data:** A workflow you actually know (a job you had, a chore, a club process) — or invent a realistic one.

**Tasks:**
1. Copy the format from `../shared/skill_files/ap_invoice_triage.SKILL.md`: name, description (when to trigger), steps, guardrails, output shape.
2. Write your `.SKILL.md` in `../shared/skill_files/`.
3. Include at least two guardrails a human would apply.
4. Bonus: run an LLM against your skill file with 5 test inputs and grade the outputs.

**Deliverable:** A `*.SKILL.md` file committed to `shared/skill_files/` with a PR-style description.

**XP:** 100 · **Badge:** 📜 Skill Author

---

## 🏅 Challenge 7 — Beat the Eval Baseline

**Context:** The triage agent scores ~90% priority accuracy against `../shared/cases/tickets.csv` — "Update billing address" gets `medium` but the ground truth says `low`. A real FDE fixes the failure category, not the test.

**Data:** `../experiments/typescript/customer_triage_agent/src/eval.ts` + `tickets.csv`.

**Tasks:**
1. Run `npm run eval` in the TypeScript experiment. Note the failure report.
2. Fix the classifier so priority accuracy reaches 100% — hint: "update billing address" is a routine request, add a routine-change signal.
3. Add 3 new labeled tickets to `tickets.csv` (harder edge cases) and keep accuracy ≥ 90%.
4. Write a 3-line "eval report" in `reports/challenge-07-eval.md`: baseline, fix, new numbers.

**Deliverable:** `reports/challenge-07-eval.md` plus the code and data changes.

**XP:** 150 · **Badge:** 📈 Eval Engineer

---

## How to submit a challenge

1. Create a new branch from `feat/fde-learning-kit`.
2. Add your changes and a short `CHALLENGE-NOTES.md` describing what you changed and why.
3. Run `make test` before committing.
4. Share the branch with a mentor or teammate for review.

## Leaderboard idea

If you are studying with others, track completed challenges in a shared sheet:

| Name | C1 | C2 | C3 | C4 | C5 | C6 | C7 | Total XP |
|------|----|----|----|----|----|----|----|----------|
| You  | 150 | 150 | 100 | 100 | 150 | 100 | 150 | 900 |

When you complete all seven challenges, you earn the 🎖️ FDE Master badge.
