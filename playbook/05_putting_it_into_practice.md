# 05 — How to Start Putting This Into Practice

> **Learning objective:** Design a one-week FDE pilot with a measurable outcome.  
> **XP reward:** 200 XP · **Badge:** 🚀 Pilot Commander

The FDE workflow is a loop, not a checklist. Each cycle teaches you something about the customer, the data, and what the automation can safely own.

## 🧠 Infographic — The Pilot Loop

```mermaid
flowchart LR
    A[Pick one painful, repeatable flow] --> B[Automate with cheapest tool]
    B --> C[Measure the number it should move]
    C --> D[Govern from day one]
    D --> E[Iterate]
    E --> A
```

## 🎨 Design System / Workflow

The pilot workflow is intentionally small and safe:

| Step | Input | Output | Time box |
|------|-------|--------|----------|
| **Pick** | Task audit + blast-radius map | One focused flow + one metric | 1 day |
| **Automate** | MVP spec + sample data | Working automation + fallback | 2–3 days |
| **Measure** | Baseline + live runs | Before/after comparison | 2 days |
| **Govern** | Automation + stakeholders | Approval gates, logs, kill switch | 1 day |
| **Iterate** | Metrics + feedback | Expanded scope or next flow | Ongoing |

## The pilot loop

### 1. Pick one painful, repeatable flow
Choose a process that passes the three tests from `01_find_work_worth_automating.md` and has a clear owner who cares about the outcome.

### 2. Automate with tools you already run
Start with the cheapest tool that can do the job. If a spreadsheet formula or an if-this-then-that flow handles it, use that. Add AI only when the deterministic approach breaks.

### 3. Measure the outcome
Tie every deployment to a number it should move. Examples:

- Time per ticket reduced from 12 minutes to 3 minutes.
- Invoice errors caught before payment.
- Orders flagged for expedite within 1 hour of receipt.

### 4. Govern from day one
Set approval gates, logging, and kill switches before you expand scope. The first user should trust the system enough to ignore it.

### 5. Iterate
Run the loop again. Expand scope only after the current automation is reliable and measurable.

## Baseline before you build

Every engagement starts by measuring the current state in the customer's numbers — not your estimates. Baseline five numbers before you write any code:

| Metric | What it means | Example (accounts payable) |
|--------|---------------|----------------------------|
| Process steps | Real steps, not the imagined process | 17 → 7 |
| Cycle time | Days from start to finish | 24 days → 6 |
| Exception loops | Times work loops back for rework | 6 → 1 |
| Straight-through rate | % of items needing zero human touch | 18% → 87% |
| Cost per unit | Dollars per invoice/order/ticket | $31 → $6 (80% reduction) |

Then match the value bucket to the buyer: **CFOs** buy cost savings and close time (month-end close: 22 days–6 weeks → 4–8 days); **CHROs** buy hiring speed and faster onboarding; and any C-suite reacts when you show the monthly cost of the agent next to the process it replaced.

**Engagement timeline:** Audit & proof of concept (4 weeks) → build the agents (4 weeks) → show the before/after at 3 and 6 months. Most AI pilots fail because a team slaps AI on the business — a license rolled out to everyone, or an agent that misreads the workflow.

## Evals before you trust it

If a customer is spending real money on an AI deployment, they need proof it works — not a demo. The full loop is **Audit → Build → Evals → Deploy → Observe → Improve**, and evals get built alongside the agent, not after:

1. **Collect evaluation cases** — the ~50 inputs that represent the real distribution, including the ugly ones.
2. **Run them and report a pass rate** — e.g., "41/50 runs passed (82%)" — plus **failure categories** ("9 missing data, 5 wrong record pulled").
3. **Fix the categories, re-run.** That loop is the eval suite.

Then deploy gradually: **sandbox first, smallest useful action, grant more autonomy only after the system proves reliable.** The `customer_triage_agent` experiment has this shape — `src/eval.ts` scores the classifier against labeled tickets (`npm run eval`), and tickets with no signal roll back to `manual_review` instead of guessing.

## Your first FDE week

- **Monday:** List every app that holds your stuff. Which one wins when they disagree? How do you route between them?
- **Tuesday:** Write down 20 things you did last week — paid a bill, canceled a subscription.
- **Wednesday:** Map one process step by step, with every exception — how you pay a bill, or how you submit an invoice.
- **Thursday:** Sort every step into the 4 buckets: delete, plain code, agent, human.
- **Friday:** Reach out to one SMB (or one internal team) and offer to fix one workflow end-to-end — skill files, the agents, and a timeline.

Do the first one for free if you have to. The experience pays for the next one at five or six figures.

Write it up as you go with `../reports/template_audit.md` — the document is the deliverable an FDE hands a client, and it's your best portfolio piece later.

## The 80/20 rule for FDE pilots

- 80% of the value usually comes from 20% of the workflow. Find that 20% first.
- 80% of the risk comes from the 20% of edge cases where the automation can make an expensive mistake. Identify those before you ship.
- 80% of adoption comes from making the human's job easier, not from eliminating the human.

## What to ship in week one

A useful week-one deliverable is often not a full agent. It is a dashboard, a daily report, or a classification preview. It proves value, surfaces edge cases, and gives the customer something concrete to react to.

## Common anti-patterns

- **Boiling the ocean.** Automating an entire department at once. Pick one flow.
- **Tool-first thinking.** Buying an agent platform before understanding the work.
- **Ignoring the exception path.** Every automation has a fallback. Define it early.
- **Forgetting the user.** If the person doing the work does not trust the output, the automation will be ignored.

## 📊 Worked example with data

Using `../shared/cases/orders.csv`, a one-week pilot could target overnight order triage. The current baseline: the planner reviews **all 10 orders** each morning in ~30 minutes. After the pilot:

| Metric | Baseline | Pilot target |
|--------|----------|--------------|
| Orders reviewed manually | 10 | 3 (high-value or disrupted only) |
| Time to first expedite flag | 30 min | 5 min |
| Orders auto-routed to standard | 0 | 5 |
| Wrong routes caught in review | — | 0 |

The single number to move: **time from order receipt to expedite decision**.

## 🏆 Quest 05 — The One-Page Pilot Brief

**Reward:** 200 XP · **Badge:** 🚀 Pilot Commander

Write a one-page pilot brief for `../shared/cases/orders.csv`:

1. **The single metric** it should move.
2. **Which orders** can be fully automated (with rule names).
3. **Which orders** need human approval.
4. **The fallback** when the classifier is unsure.
5. **The week-one deliverable** (dashboard, report, or preview).

**Acceptance criteria:**
- [ ] One metric defined with a baseline.
- [ ] At least 3 orders assigned to automation.
- [ ] At least 2 orders assigned to human approval.
- [ ] Fallback rule is explicit.
