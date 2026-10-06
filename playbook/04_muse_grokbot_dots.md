# 04 — Where Muse, GrokBot, and Dots Fit

> **Learning objective:** Match a consumer AI agent to a real task and its risks.  
> **XP reward:** 150 XP · **Badge:** 🧭 Agent Scout

The consumer and enterprise agent landscape is moving fast. Three of the most visible always-on agents are Meta's Muse, xAI's Grok Bot, and OpenAI's Dots. As an FDE, you care less about the hype and more about when each one is the right tool for a customer workflow.

## 🧠 Infographic — The Personal Agent Landscape

```mermaid
mindmap
  root((Always-on agents))
    Meta Muse
      Free tier
      Consumer tasks
      Meta ecosystem
    xAI Grok Bot
      AI teammate
      Browser + terminal
      Beta
    OpenAI Dots
      Cloud computers
      App connectors
      Pro pricing
```

## 🎨 Design System / Workflow

Treat agent selection as a **fit-score workflow**:

| Input dimension | Muse | Grok Bot | Dots |
|-----------------|------|----------|------|
| User ecosystem | Meta apps | Any browser | ChatGPT ecosystem |
| Task style | Personal errands | Research + coding | Recurring background work |
| Data sensitivity | Consumer | Evaluate carefully | Check tenancy + region |
| Budget | Free tier helps | Varies | Higher |

## Meta Muse

**Positioning:** A personal AI assistant built around Meta's app ecosystem and a growing set of connectors.

**Best for**

- Personal productivity: shopping, reminders, travel, scheduling.
- Users already inside Meta services.
- Low-cost experimentation — free tier available.

**Watch out for**

- Fewer third-party connectors than enterprise-focused agents.
- Data-privacy questions for business use.
- Strongest when the task is consumer-shaped, not operations-shaped.

## xAI Grok Bot

**Positioning:** An "AI teammate" that can use a browser, terminal, and files to perform multi-step tasks.

**Best for**

- Research and coding workflows.
- Users who want an agent that can actively operate a computer.
- Teams comfortable with beta software and iteration.

**Watch out for**

- Still beta; behavior can be unpredictable.
- Security boundaries around shared computers are still maturing.
- Pricing and availability depend on Grok subscription tiers.

## OpenAI Dots

**Positioning:** Persistent agents inside the ChatGPT ecosystem, each with its own cloud computer and app connectors.

**Best for**

- Recurring background work: monitoring inboxes, preparing reports, drafting responses.
- Teams already paying for ChatGPT Enterprise or Pro.
- Workflows that need to continue running after the user leaves.

**Watch out for**

- Pro plan is expensive for broad team rollout.
- Not available in all regions.
- Consequential actions require careful approval policies.

## The decision framework

| Question | Muse | Grok Bot | Dots |
|----------|------|----------|------|
| Is the user mostly in Meta's ecosystem? | Yes | No | No |
| Does the task need a browser/computer operator? | No | Yes | Partial |
| Does it need to run in the background for hours? | Yes | Yes | Yes |
| Is cost a primary concern? | Free tier helps | Varies | Higher |
| Is this an enterprise workflow with sensitive data? | Usually no | Evaluate carefully | Check region/tenancy |

## What this means for FDEs

Most customer workflows will not be solved by dropping a Muse, Grok Bot, or Dots into the environment. Instead, you will use these consumer agents as inspiration for what is possible, then build a narrower, safer, customer-owned agent that fits the customer's data, approval rules, and infrastructure.

## 📊 Worked example with data

Take `TIC-106` from `../shared/cases/tickets.csv`: "Refund for duplicate charge. I was charged twice for my subscription this month. I need a refund for the duplicate."

| Agent | Could handle it? | What it would need | Risk |
|-------|------------------|--------------------|------|
| Muse | Maybe | Access to billing system, refund policy | Consumer-grade, no audit trail |
| Grok Bot | Yes | Browser into billing portal, user credentials | Beta, shared computer boundary |
| Dots | Yes | Connector to billing tool, background approval | High cost, needs region check |

For an enterprise, the FDE answer is usually: **build a customer-owned refund agent** with the same connector logic, an approval gate, and an audit log.

## 🏆 Quest 04 — Agent Fit Scorecard

**Reward:** 150 XP · **Badge:** 🧭 Agent Scout

Pick one ticket from `../shared/cases/tickets.csv` and score Muse, Grok Bot, and Dots from 1–5 on:

1. **Fit for the task**
2. **Data safety**
3. **Cost reasonableness**
4. **Auditability**

Then write one sentence: which agent would you recommend as a *prototype*, and what customer-owned safeguard would you add before production?

**Acceptance criteria:**
- [ ] One ticket selected and analyzed.
- [ ] Three agents scored on all four dimensions.
- [ ] Production safeguard identified.
