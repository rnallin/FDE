# 08 — Extra Challenges

> **Learning objective:** Go deeper by extending the playbook and the experiments with real constraints.
> **Total XP available:** 1,650 XP (900 Phase 1 + 750 Phase 2)

These challenges are harder than the module quests. They are designed to be completed after you finish the main playbook and run the experiments.

- **Phase 1 (Challenges 1–7):** deepen the SMB pilot skills — better classifiers, rejection paths, evals, dashboards.
- **Phase 2 (Challenges 8–13):** the enterprise tier from [Module 11](11_enterprise_tier.md) — identity, privacy, durability, resilience, and commercial proof, built on the same experiments.

---

## Phase 1 — Pilot skills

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

## Phase 2 — The enterprise tier

These challenges implement the gap column of the fifteen-build map in `11_enterprise_tier.md`. They run against the same experiments — the enterprise tier is a wrapper of accountability around a core you already built.

## 🏅 Challenge 8 — Permission-Scoped Triage

**Context:** SaaS Support Co. wants to sell the triage agent to a hospital network. The security review asks: "can the agent ever expose another department's tickets?" This is builds #1 and #4 from Module 11, kit-sized.

**Data:** Create `../shared/cases/tickets_scoped.csv` — a copy of `tickets.csv` with two new columns: `department` (`support`, `billing`, `engineering`) and `min_role` (`agent`, `manager`).

**Tasks:**
1. In `../experiments/typescript/customer_triage_agent/src/index.ts`, accept `x-user-role` and `x-user-department` request headers.
2. Enforce a policy of at most 3 rules, e.g.: agents see only their own department's tickets; managers see their department plus `general_inquiry`; admins see all.
3. A denied request returns `{ restricted: true }` — never the subject or body — and writes a denial to the log.
4. Add Vitest coverage proving a cross-department request leaks nothing (no subject/body/category in the response).

**Deliverable:** `tickets_scoped.csv`, the policy rules, and the new tests.

**XP:** 150 · **Badge:** 🔐 Access Engineer

---

## 🏅 Challenge 9 — PII Redaction & Unmasking Proxy

**Context:** The same hospital network says ticket bodies may contain patient emails, phone numbers, and ID numbers — and none of it may hit the classifier or the logs raw. Build #6 from Module 11.

**Tasks:**
1. Add middleware in `src/index.ts` that runs before `classify`: regex-swap emails, phone numbers, and SSN/card-like patterns for stable placeholders (`PII-1`, `PII-2`, …) kept in a per-request vault map.
2. Persist only the redacted body to D1, and write an audit entry (`ticket_id`, redaction count, pattern types) — never persist the vault itself.
3. Include `pii_redactions` in the response; leave `/approve` unchanged.
4. Tests: a ticket containing an email and phone classifies identically to its clean version, and the stored row contains no PII.

**Deliverable:** The middleware, the audit-table migration, and tests. `reports/challenge-09-pii.md` describing what you do *not* store and why.

**XP:** 150 · **Badge:** 🕶️ Privacy Engineer

---

## 🏅 Challenge 10 — Durable Approval Gate

**Context:** `approvalStore` is an in-memory `Map` — every redeploy silently loses pending approvals. When an approval is a legal record, that is unacceptable. Build #7 from Module 11.

**Tasks:**
1. Move pending approvals into D1: use `approval_status` on `tickets` (see `src/db/schema.sql`) or add an `approvals` table (`ticket_id`, `status`, `requested_at`, `decided_at`, `decided_by`).
2. Make `/approve` idempotent: re-deciding an already-decided ticket returns the stored decision instead of an error.
3. Add expiry: approvals pending longer than 24h return `expired` and escalate to `manual_review`.
4. Tests: a pending approval survives a fresh request context (no shared `Map`), double-approve is safe, and expiry escalates.

**Deliverable:** The schema migration, the D1-backed approval path, and tests.

**XP:** 150 · **Badge:** ⏳ Workflow Engineer

---

## 🏅 Challenge 11 — Chaos & Failover Harness

**Context:** The customer's network drops packets and the Slack webhook times out at random. Build #13 from Module 11: prove the agent degrades gracefully instead of crashing.

**Tasks:**
1. Add a fault-injection flag to the worker (e.g., `env.CHAOS = "off" | "latency" | "fail"`) that wraps the Slack client and the D1 insert.
2. Define the degradation ladder: classification must work without Slack; a failed approval post falls back to `manual_review`; a failed D1 insert still returns the classification with `persisted: false`.
3. Tests: with `CHAOS=fail`, `/classify` still returns 200 with a classification and `approval_status: "manual_review"`.
4. Write the degradation contract — three lines stating what is guaranteed under each failure mode.

**Deliverable:** The chaos flag, the tests, and the degradation contract in `reports/challenge-11-chaos.md`.

**XP:** 100 · **Badge:** 🌪️ Resilience Engineer

---

## 🏅 Challenge 12 — Cost & ROI Attribution

**Context:** Renewal is coming. The CFO wants minutes saved and inference spend per department, not a demo. Builds #9 and #14 from Module 11.

**Tasks:**
1. Log per classification: `department`, `latency_ms`, whether the LLM path ran (token estimate), and `requires_approval`.
2. Emit a weekly report: tickets per department, % auto-routed, estimated minutes saved (baseline: 5 min manual triage per ticket), and spend per department.
3. Add one anomaly rule: any department whose spend exceeds 2× its trailing average gets flagged in the report.
4. Render it as `reports/challenge-12-roi.md` or extend your Challenge 4 dashboard.

**Deliverable:** The logging fields, the report generator, and one flagged-anomaly example.

**XP:** 100 · **Badge:** 💰 FinOps Analyst

---

## 🏅 Challenge 13 — Discovery → SOW Brief

**Context:** An exec says "we want AI for support." Convert that into a scoped 4-week engagement a buyer can sign. Build #11 from Module 11.

**Tasks:**
1. Run the five human-API questions from Module 01 against Case 2 (`06_business_cases.md`).
2. Fill `../reports/template_audit.md`: baseline, scope in / scope out, the single success metric.
3. Add a mermaid architecture diagram and a 4-week plan (audit → build → evals → deploy) with one signable deliverable per week.
4. Price the riskiest assumption: state what you would measure in week 1 to confirm or kill the project.

**Deliverable:** `reports/challenge-13-sow.md` — the filled audit template plus the 4-week plan.

**XP:** 100 · **Badge:** 📄 Engagement Lead

---

## How to submit a challenge

1. Create a new branch from `feat/fde-learning-kit`.
2. Add your changes and a short `CHALLENGE-NOTES.md` describing what you changed and why.
3. Run `make test` before committing.
4. Share the branch with a mentor or teammate for review.

## Leaderboard idea

If you are studying with others, track completed challenges in a shared sheet:

**Phase 1 — 900 XP**

| Name | C1 | C2 | C3 | C4 | C5 | C6 | C7 |
|------|----|----|----|----|----|----|----|
| You  | 150 | 150 | 100 | 100 | 150 | 100 | 150 |

**Phase 2 — 750 XP**

| Name | C8 | C9 | C10 | C11 | C12 | C13 |
|------|----|----|-----|-----|-----|-----|
| You  | 150 | 150 | 150 | 100 | 100 | 100 |

Completing all thirteen challenges contributes 1,650 XP toward the 🎖️ FDE Master badge (see `07_gamification.md` for the full threshold).
