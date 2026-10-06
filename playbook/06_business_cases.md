# 06 — Business Cases

> **Learning objective:** Apply the FDE lens to four realistic workflows.  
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

## Case 4 — Compliance document review

**Context:** A legal team reviews contracts and policy documents to check for required clauses and risky language.

**Current pain:** Junior reviewers spend days reading long documents and often miss standard issues.

**Automation target:** Pre-screen documents, highlight missing clauses and risky phrases, and produce a draft review for a human to finalize.

**Key decisions:**
- What is the agent allowed to decide? Nothing. It only highlights and drafts.
- What does the human review? Every flagged item and the final judgment.
- How do you measure quality? Precision and recall of flagged clauses compared to expert review.

**Sample rule from data:** `IF clause 'limitation of liability' is missing THEN flag for attorney review`.

## 🏆 Quest 06 — Complete the FDE Worksheet

**Reward:** 250 XP · **Badge:** 🏆 Case Solver

For each of the four cases above, fill out the worksheet:

| Case | Outcome | Deterministic rule | Judgment task | Human gate | Metric |
|------|---------|--------------------|---------------|------------|--------|
| Supply-chain | | | | | |
| Support triage | | | | | |
| Invoice approval | | | | | |
| Compliance review | | | | | |

**Acceptance criteria:**
- [ ] All four cases completed.
- [ ] Each row has a concrete rule and a measurable metric.
- [ ] At least one judgment task uses an LLM and one uses a deterministic rule.
