# 01 — How to Find the Work Worth Automating

> **Learning objective:** Identify automatable work using a task audit and three filters.  
> **XP reward:** 150 XP · **Badge:** 🔍 Glue Hunter

The biggest mistake in AI automation is starting with the tool. The right place to start is the work.

## 🧠 Infographic — The Automation Funnel

```mermaid
flowchart TD
    A[All recurring tasks] --> B{Repetitive?}
    B -->|yes| C{Rule-shaped?}
    B -->|no| X[Leave with human]
    C -->|yes| D{High-volume?}
    C -->|no| X
    D -->|yes| E{Low blast radius?}
    D -->|no| F[Candidate for later]
    E -->|yes| G[Automate first]
    E -->|no| H[Add human approval]
```

## 🎨 Design System / Workflow

The "Find the Work" system has three reusable components:

| Component | Input | Output | Quality gate |
|-----------|-------|--------|--------------|
| **Task Log** | One week of activity per person | List of recurring tasks with frequency and pain | Includes time spent and annoyance score |
| **Automation Filter** | Recurring tasks | Shortlist of quick-win candidates | Passes 3/4 tests (repetitive, rule-shaped, high-volume, low blast radius) |
| **Tool Matcher** | Candidate task | Decision: deterministic tool or AI agent | Least-intelligent-tool rule |

## Follow the human glue

The best automation targets are the tasks that keep people busy but do not keep them engaged. Reid McConkey, a builder in this space, describes it as "follow the human glue":

- Where do people copy and paste between systems?
- Where do they re-key data nobody owns?
- Where do handoffs happen in chat, email, or spreadsheets?

These are the places where automation pays off fastest, because the work is already defined by the existing process.

## The task audit

For one normal week, have each person list:

- The recurring tasks they do.
- How long each takes.
- How often it happens.
- How annoying it is.

You are not looking for the hardest work. You are looking for the most boring work that follows a pattern.

## The three tests

Run each candidate task through these filters.

### 1. Repetitive
The same shape of work happens daily or weekly. Example: "Review every invoice over $5,000 and flag it for approval."

### 2. Rule-shaped
An experienced person could write the logic down on one page, including the exceptions. If the answer is always "it depends on context and judgment," it is usually a bad first target.

### 3. High-volume
Saving five minutes per instance adds up to hours per week. If it only happens once a month, the payoff is usually too small.

### Bonus test: Low blast radius
If the automation gets it wrong, can you spot and undo the mistake cheaply? Start where the cost of a wrong answer is small.

## Deterministic vs. AI-shaped work

Not every automation needs AI.

- **Deterministic work** — same input always produces same output. Use if-this-then-that tools like n8n, Make, or Zapier. They are cheaper, faster, and easier to debug.
- **Judgment-shaped work** — the output depends on context, language, or fuzzy signals. This is where LLMs and agents can help. Examples: classifying the urgency of an email, summarizing a contract, or drafting a first response to a support ticket.

A good rule of thumb: use the least intelligent tool that can do the job. Add AI only when the cheaper deterministic approach breaks down.

## 📊 Worked example with data

Open `../shared/cases/orders.csv`. Here is how the three tests look for the first three rows:

| Order | Repetitive? | Rule-shaped? | High-volume? | Low blast radius? | Verdict |
|-------|-------------|--------------|--------------|-------------------|---------|
| ORD-001 Standard restock | yes | yes (value + lead time) | yes (daily restocks) | yes | **Automate** |
| ORD-002 Cold-chain failure | yes | partially (needs LLM to read note) | yes | no (perishable, high cost) | **Automate with approval** |
| ORD-003 Hospital replacement | yes | yes (Medical Devices + value) | medium | no | **Automate with approval** |

ORD-002 is a good example of **deterministic + AI-shaped** work: the disruption flag and category can be rule-checked, but the note "Cold-chain supplier reported equipment failure" may need an LLM to confirm urgency if the rule is not confident.

## 🏆 Quest 01 — Audit Three Tasks

**Reward:** 150 XP · **Badge:** 🔍 Glue Hunter

1. List three recurring tasks you or a teammate do every week.
2. Score each task from 1–5 on **repetitiveness**, **rule-shape**, **volume**, and **blast radius** (1 = bad for automation, 5 = great).
3. Pick the single highest-scoring task and write one sentence explaining why a deterministic tool or an LLM is the right fit.

**Acceptance criteria:**
- [ ] Three tasks listed with scores.
- [ ] One task selected.
- [ ] Tool choice justified with the least-intelligent-tool rule.
