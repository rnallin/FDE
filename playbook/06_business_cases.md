# 06 — Business Cases

> **Learning objective:** Apply the FDE lens to seven realistic workflows.  
> **XP reward:** 250 XP · **Badge:** 🏆 Case Solver

These four cases connect the theory to real operational workflows. Each case asks the same FDE questions: What is the outcome? What data do we have? Where does the human stay in charge?

## 🧠 Infographic — The FDE Case Map

```mermaid
mindmap
  root((Business cases))
    Supply-chain
      Disruption flags
      Perishables
      Value thresholds
    Support triage
      Categories
      Priorities
      Approval gates
    Invoice approval
      Amount rules
      Supplier whitelist
      Exceptions
    Compliance review
      Clause detection
      Risk phrases
      Human finalizes
    Quote-to-cash
      Process mining
      Loops and handoffs
      4-bucket sorting
    SMB accounting
      Client book intake
      Collections re-asks
      Partner rework
```

## 🎨 Design System / Workflow

Every case uses the same FDE worksheet:

| Field | What to capture | Example answer |
|-------|-----------------|----------------|
| **Outcome** | The business number that improves | Reduce triage time from 12 min to 3 min |
| **Data** | Inputs the agent can read | `orders.csv`, `tickets.csv` |
| **Deterministic rule** | A rule that handles part of the work | `IF disruption_flag = yes THEN expedite` |
| **Judgment task** | Where a model adds value | Read free-text notes to confirm urgency |
| **Human gate** | Where a person must stay in charge | Refunds and service-down reports |
| **Metric** | How you measure success | Time to decision, error rate |

## Case 1 — Supply-chain expedite routing

**Context:** A retailer receives hundreds of supply-chain orders per week. Some orders need expedited shipping because of disruption, perishable goods, or high customer value.

**Current pain:** A planner manually reviews every order each morning and flags urgent ones. The review takes 2-3 hours and misses orders that arrive overnight.

**Automation target:** Read incoming orders, classify urgency, and route high-priority orders to an expedite queue with a short human approval step.

**Matching experiment:** `../experiments/python/supply_chain_automation/`

**Key decisions:**
- Which signals matter? Disruption flag, product category, delivery window, order value.
- When is the classifier fully autonomous? Low-value, non-disrupted orders.
- When does a human approve? High-value or disrupted orders.

**Sample rule from data:** `IF product_category = 'Perishables' AND lead_days <= 2 THEN high urgency`.

## Case 2 — Customer-support triage

**Context:** A SaaS company receives support tickets by email, chat, and web form. Agents spend the first few minutes of every ticket deciding what it is and who should handle it.

**Current pain:** Triage is inconsistent at peak hours, so urgent issues sit in general queues.

**Automation target:** Classify each incoming ticket by category and priority, then route it to the right team. For billing and technical issues that affect revenue or service uptime, require approval before any action.

**Matching experiment:** `../experiments/typescript/customer_triage_agent/`

**Key decisions:**
- What categories matter? Account access, billing, technical issues, feature requests, general inquiries.
- What is high blast radius? Refunds, service-down reports, duplicate charges.
- What can be auto-routed? Low-priority general inquiries and feature requests.

**Sample rule from data:** `IF category = 'billing' AND body contains 'refund' THEN route to senior approval`.

## Case 3 — Invoice approval

**Context:** A finance team pays supplier invoices. Some invoices are routine; others contain unusual line items or exceed standard amounts.

**Current pain:** Every invoice goes through the same review queue, creating delays for trusted suppliers and missed flags for suspicious invoices.

**Automation target:** Auto-approve routine invoices under a threshold with no exceptions, and route exceptions to a senior approver.

**Key decisions:**
- What makes an invoice "routine"? Same supplier, same line items, same amount range.
- What is the approval threshold? Usually a dollar amount plus a supplier whitelist.
- What is the fallback? Any invoice the system is unsure about goes to a human.

**Sample rule from data:** `IF supplier IN whitelist AND amount <= threshold AND no unusual line items THEN auto-approve`.

**Baseline → target (real AP example):**

| Metric | Before | After |
|--------|--------|-------|
| Process steps | 17 | 7 |
| Cycle time | 24 days | 6 days |
| Exception loops | 6 | 1 |
| Straight-through rate | 18% | 87% |
| Cost per invoice | $31 | $6 |

Much of that jump came from fixing the process itself — not from the model. FDEs usually reallocate the best finance people to higher-value work like FP&A.

## Case 4 — Compliance document review

**Context:** A legal team reviews contracts and policy documents to check for required clauses and risky language.

**Current pain:** Junior reviewers spend days reading long documents and often miss standard issues.

**Automation target:** Pre-screen documents, highlight missing clauses and risky phrases, and produce a draft review for a human to finalize.

**Key decisions:**
- What is the agent allowed to decide? Nothing. It only highlights and drafts.
- What does the human review? Every flagged item and the final judgment.
- How do you measure quality? Precision and recall of flagged clauses compared to expert review.

**Sample rule from data:** `IF clause 'limitation of liability' is missing THEN flag for attorney review`.

## Case 5 — Quote-to-cash process mining

**Context:** A $5B-revenue software company with 150+ products believed its quote process was 7 steps: Build quote → Submit → Deal desk → Approve → Send → Negotiate → Sign.

**Current pain:** Sales complained about slow approvals, but nobody agreed on where the delays actually were.

**Automation target:** Mine the CRM history with process-mining agents, expose the real step count and loops, then re-sort every step into the 4 buckets.

**Matching data:** `../shared/cases/quote_process.csv`

**Key findings:**
- Process mining found **20 steps and 7 loops** — not 7 steps.
- 61% of requests looped back early; Legal sent 12% back; 30% of new quotes needed approval again.
- Five of the 20 steps became agent steps; loops and theater steps became delete/plain-code candidates.

**Key decisions:**
- Which steps are loops worth deleting rather than optimizing?
- Which approvals genuinely need a human versus a plain-code check?
- How do you prove the real process to the CRO with data, not opinions?

## Case 6 — SMB accounting firm

**Context:** A 60-person accounting firm had $12M in revenue, 400 clients, and four systems. Every client sent books in a different format — including a photo of a notebook.

**Current pain:** The firm believed it had 6 steps; it actually had 14. Collections needed a re-ask 70% of the time, and a partner sent work back 35% of the time.

**Automation target:** Normalize client intake formats with an agent, auto-flag missing collections items, and reduce partner rework loops.

**Key decisions:**
- Which intake variations can an agent normalize, and which need a human call?
- How do you price every loop in money and in time so the partner sees the ROI?
- What is the smallest workflow you can fix end-to-end in one week?

## Case 7 — Claims intake: ship a queue, not an oracle

**Context:** An insurer's claims team processes **800 documents a day by hand**. You sat with them for two days before writing anything, because the process in the wiki is not the process (see Module 01).

**Current pain:** Field extraction (claimant, policy number, dates, amounts) is slow and error-prone, but a *wrong extraction* is much worse than a slow one — a misparsed policy number pays the wrong claim.

**The accuracy trap:** Your extraction agent gets **94% of fields right**. Sounds great — until you notice that is a failure every 16 documents, and the business tolerates **1 in 500**. A 94%-accurate oracle deployed on decisions would create ~400 bad decisions a week.

**Automation target:** Do **not** automate the decision. Automate extraction, attach a confidence score to every field, route low-confidence fields to a human reviewer, and ship a **review queue** — a sidekick pattern, not a background agent (see Module 02).

**Key decisions:**
- Measure **minutes per claim**, not accuracy — that's the number the budget renews on.
- Which fields can be plain code (format checks, policy-number validation against the system of record) versus agent judgment?
- What confidence threshold routes to the human queue, and who tunes it after the first month?
- How do the eval cases represent the ugly tail — photos of handwritten forms, not clean PDFs?

## 🏆 Quest 06 — Complete the FDE Worksheet

**Reward:** 250 XP · **Badge:** 🏆 Case Solver

For each of the seven cases above, fill out the worksheet:

| Case | Outcome | Deterministic rule | Judgment task | Human gate | Metric |
|------|---------|--------------------|---------------|------------|--------|
| Supply-chain | | | | | |
| Support triage | | | | | |
| Invoice approval | | | | | |
| Compliance review | | | | | |
| Quote-to-cash | | | | | |
| SMB accounting | | | | | |
| Claims intake | | | | | |

**Acceptance criteria:**
- [ ] All seven cases completed.
- [ ] Each row has a concrete rule and a measurable metric.
- [ ] At least one judgment task uses an LLM and one uses a deterministic rule.
- [ ] For quote-to-cash, at least two steps are marked for deletion rather than optimization.
