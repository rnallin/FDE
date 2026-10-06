# 04 — Where Muse, GrokBot, and Dots Fit

The consumer and enterprise agent landscape is moving fast. Three of the most visible always-on agents are Meta's Muse, xAI's Grok Bot, and OpenAI's Dots. As an FDE, you care less about the hype and more about when each one is the right tool for a customer workflow.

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

## Exercise

Pick one of the support tickets in `../shared/cases/tickets.csv`. Which of the three agents could handle it best? What would each agent need access to? What could go wrong?
