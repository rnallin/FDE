# 02 — Where Agents Belong

> **Learning objective:** Decide where an agent should live and where a human must stay in charge.  
> **XP reward:** 150 XP · **Badge:** 🛡️ Gatekeeper

Once you know what work to automate, the next question is: where should the agent live, and where must a human stay in charge?

## 🧠 Infographic — The Agent Placement Matrix

```mermaid
quadrantChart
    title Agent Autonomy vs. Blast Radius
    x-axis Low Blast Radius --> High Blast Radius
    y-axis Low Autonomy --> High Autonomy
    quadrant-1 Autonomous actor
    quadrant-2 Recommend only
    quadrant-3 Fully autonomous
    quadrant-4 Act with approval
    "Suggest a label": [0.1, 0.2]
    "Route a ticket": [0.2, 0.5]
    "Send a customer email": [0.6, 0.5]
    "Approve a refund": [0.8, 0.3]
    "Move $50,000": [0.95, 0.9]
```

## 🎨 Design System / Workflow

The agent placement workflow has four decision gates:

| Gate | Question | If "yes" | If "no" |
|------|----------|----------|---------|
| **Scope** | Can the agent touch only the data it needs? | Move to autonomy gate | Narrow scope |
| **Autonomy** | Is the action reversible and low-cost? | Auto-act with audit | Require approval |
| **Duration** | Should the agent keep running in the background? | Use always-on agent | Use session agent |
| **Blast radius** | Could a wrong action cause serious harm? | Add human approval | Let it run |

## The agent placement matrix

| Dimension | Question |
|-----------|----------|
| **Scope** | What data and tools can the agent touch? |
| **Autonomy** | Can it act, or only recommend? |
| **Duration** | Is it a one-off session, or is it always running? |
| **Blast radius** | If it is wrong, how much damage can it do? |

Use these dimensions to decide whether an agent should be a helper, a copilot, or an autonomous actor.

## Human-in-the-loop patterns

1. **Recommend only.** The agent suggests a decision. A human approves or ignores it. Best for high-blast-radius work like refunds, medical decisions, or large purchases.
2. **Act with approval.** The agent proposes an action and waits for explicit approval before executing. Best for medium-risk work like sending a customer email or updating a record.
3. **Act with audit.** The agent acts automatically, but every action is logged and reviewable. Best for low-risk, high-volume work like routing a ticket or sorting an inbox.
4. **Fully autonomous.** The agent acts with no approval, but only inside a tightly bounded sandbox. Best for clearly safe tasks like running a scheduled report.

## Session agents vs. always-on agents

- **Session agents** do one task while you watch, then stop. Most coding copilots and chatbots work this way.
- **Always-on agents** keep running, watch data, and check in with you at key moments. Examples include OpenAI's Dots, Meta's Muse, and xAI's Grok Bot.

Always-on agents are more powerful and more dangerous. They need tighter scoping, clearer approval gates, and better logging.

## Build inside their systems of record

Put the agent in the tools the customer already uses. If the action lives in Salesforce, mine Salesforce and act in Salesforce. If a human must approve, deliver the approval as a Slack message. Staff keep working where they already work — zero retraining.

**Anti-pattern:** pitching a customer on migrating to a new AI-native CRM or ERP. Many of them spent years and $10M+ on their last migration; the pitch is over before it starts. The exception is an SMB that has yet to adopt a CRM at all — put them on one.

**Scale tactic (private-equity style):** group customers by system of record — one delivery track for NetSuite shops, one for Dynamics shops. Learn what each tool offers and where the gaps are, then connect it to the rest of the stack (Ramp, Brex, Blackline, Concur, Expensify). You solve the same problem several times and sell to the same buyer (the CFO) every time.

## Sidekick vs. background agents

- **Sidekick agents** — you chat with them, they get stuff done. Dots, GrokBot, Muse, and Instinct sit here. They give roughly **10–20% faster output**.
- **Background agents** — they know the job, run all the time, and ping you when they need you. They give roughly **70–80% faster output with higher accuracy**.

For FDE work, background agents usually carry the ROI — they take work off the plate entirely instead of making the human faster at it.

## Blast radius as a design tool

When in doubt, ask: "If this agent hallucinates, what is the worst thing it could do?"

- If the answer is "send a wrong email," add an approval gate.
- If the answer is "move $50,000," add multiple approvals and a human review.
- If the answer is "suggest a label," let it run autonomously.

Start with the smallest possible scope. Expand only after you have evidence that the agent is reliable.

## 📊 Worked example with data

Look at `../shared/cases/tickets.csv`:

| Ticket | Category | Priority | Blast radius | Suggested pattern |
|--------|----------|----------|--------------|-------------------|
| TIC-101 Cannot log in | account_access | high | Medium (user locked out) | **Act with approval** for password reset |
| TIC-105 Service is down | technical_issue | high | High (revenue impact) | **Recommend only** until root cause confirmed |
| TIC-110 Feedback on new design | general_inquiry | low | Low | **Fully autonomous** route to feedback bucket |

This means the same agent can run different patterns for different tickets. The pattern is data-driven, not one-size-fits-all.

## 🏆 Quest 02 — Design an Approval Policy

**Reward:** 150 XP · **Badge:** 🛡️ Gatekeeper

1. Open `../shared/cases/tickets.csv`.
2. For each ticket, choose one pattern: **Recommend only**, **Act with approval**, **Act with audit**, or **Fully autonomous**.
3. Write your policy as a decision tree with at most 5 rules.

**Acceptance criteria:**
- [ ] All 10 tickets are classified with a pattern.
- [ ] Policy is written as a decision tree.
- [ ] At least one ticket requires human approval and one can run autonomously.
