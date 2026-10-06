# 02 — Where Agents Belong

Once you know what work to automate, the next question is: where should the agent live, and where must a human stay in charge?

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

## Blast radius as a design tool

When in doubt, ask: "If this agent hallucinates, what is the worst thing it could do?"

- If the answer is "send a wrong email," add an approval gate.
- If the answer is "move $50,000," add multiple approvals and a human review.
- If the answer is "suggest a label," let it run autonomously.

Start with the smallest possible scope. Expand only after you have evidence that the agent is reliable.

## Exercise

Look at the support tickets in `../shared/cases/tickets.csv`. Design an approval policy: which tickets can the agent route automatically, and which need a human before any action is taken?
