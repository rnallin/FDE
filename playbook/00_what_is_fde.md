# 00 — What is a Forward Deployed Engineer?

> **Learning objective:** Define the FDE role and map a real process to the FDE lens.  
> **XP reward:** 100 XP · **Badge:** 🎯 Customer Ambassador

A Forward Deployed Engineer (FDE) is an engineer who works directly inside a customer's world until the customer's problem becomes their own. The term was popularized by Palantir, but the mindset is becoming common across AI, data, and automation consultancies.

## 🧠 Infographic — The FDE Flywheel

```mermaid
flowchart LR
    A[Embed with customer] --> B[Discover real pain]
    B --> C[Build custom solution]
    C --> D[Ship & measure outcome]
    D --> E[Learn & iterate]
    E --> A
```

## 🎨 Design System / Workflow

Think of an FDE engagement as a reusable workflow made of four components:

| Stage | Input | Output | Safety guard |
|-------|-------|--------|--------------|
| **Discovery** | Stakeholder interviews, raw data, shadowing | Problem statement and success metric | Truth-seeking: ask "what is the real cost?" |
| **Prototype** | Problem statement, sample data | Working MVP or classifier | YAGNI: build only what proves value |
| **Deploy** | MVP, customer sign-off | Production pipeline/agent | Approval gates, logging, kill switch |
| **Iterate** | Live metrics, user feedback | Refined solution and expanded scope | Measure real outcome, not model accuracy |

## The core idea

Instead of building a product in a headquarters and hoping it fits a customer, an FDE embeds with the customer:

- They sit in on operations, read the data, and talk to the people who actually do the work.
- They own outcomes end-to-end, from the first problem conversation to a deployed solution that changes how the customer operates.
- They build past the perimeter of what an off-the-shelf product can do, often gluing together existing tools, custom code, and AI.

## What an FDE is not

| Not an FDE | An FDE |
|------------|--------|
| A passive ticket-taker who waits for requirements documents | Someone who helps shape the requirements by understanding the business |
| A product engineer optimizing a global feature for millions of users | Someone optimizing a specific customer's outcome |
| A pure coder who only writes software | Someone who also designs workflows, trains users, and measures results |

## Key skills

1. **Ruthless truth-seeking.** You measure success by real outcomes, not by how elegant the code looks.
2. **Rapid context-building.** You can interview a logistics manager, read a CSV, and sketch a data model in the same afternoon.
3. **Custom solution building.** You know how to extend platforms with code, glue APIs together, and ship production-grade pipelines.
4. **Stakeholder translation.** You can explain a model threshold to an executive and an API rate limit to an analyst.
5. **Ownership.** You treat the customer's problem as yours until it is solved.

## Three people in one (plus communication)

The "$1M/yr FDE" playbook describes top FDEs as three jobs in one:

1. **How the work gets done.** Study the customer's systems of record (Salesforce, Dynamics, NetSuite) and the domain itself — how accounting, supply chain, or legal work actually functions.
2. **Production code.** Ship agents that call into those systems with auditability, governance, and security. A CS degree helps but is optional with today's AI engineering tools.
3. **The AI layer.** Pick the right model per workflow, decide what you can trust it with, test with evals, tune the setup, and roll back when an agent takes a wrong action.

Then sell all of it to senior leadership in numbers, not slides. When an FDE drives $10M of value, a 10% share is a $1M paycheck — which is why private equity firms now embed FDEs inside portfolio companies and pay them a share of the carry they create.

## 📊 Worked example with data

Imagine a logistics company that processes **2,000 supply-chain orders per day**. A planner named João spends **3 hours every morning** copying order status from one spreadsheet into a TMS (Transportation Management System). The copied data is only used to create a daily exception report. An FDE shadows João for one morning, confirms the pattern, and ships a small Python pipeline that pulls the CSV, enriches it with disruption flags, and writes the exception report automatically.

| Metric | Before | After |
|--------|--------|-------|
| Manual copying time | 3 h/day | 15 min review |
| Orders missed overnight | ~5% | 0% |
| Time to first exception report | 3 h | 5 min |

The automation did not replace João; it moved him into exception handling and supplier negotiation.

## Why this matters now

AI agents and automation are making it cheaper than ever to build custom solutions. The bottleneck is no longer "can we build it?" — it is "should we build it, and will it actually change the business?" That is exactly the question an FDE is trained to answer.

## 🏆 Quest 00 — The FDE Paragraph

**Reward:** 100 XP · **Badge:** 🎯 Customer Ambassador

Pick one process from your own life or work. Fill in the four fields below and deliver a single paragraph (max 5 lines) that another person could read without asking follow-up questions.

| Field | Your answer |
|-------|-------------|
| Who does the work? | |
| What data do they touch? | |
| What decision does the process produce? | |
| What happens if the decision is wrong? | |

**Acceptance criteria:**
- [ ] Four fields are answered.
- [ ] Paragraph is 5 lines or fewer.
- [ ] A teammate can understand the problem from the paragraph alone.
