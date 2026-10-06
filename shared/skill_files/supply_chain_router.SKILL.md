---
name: supply-chain-router
description: Route a purchase order to the right team and flag approval needs. Companion to the supply_chain_automation experiment — use when the deterministic rules are ambiguous and judgment is needed.
---

# Supply-Chain Router

Input is an order record (customer, product, quantity, destination, value, promised-by date).

## Steps

1. Run the deterministic rules first (see `supply_chain_automation/src/pipeline.py`). If they produce a confident answer, keep it — code is cheaper than the agent.
2. Only when rules are unsure, reason over the order:
   - `destination` ending in an embargoed or sanctioned region → `human` escalation, never auto-route.
   - Unusually large quantity vs. that customer's history → flag for review.
   - `promised_by` within 48 hours → urgent; escalate if stock is unconfirmed.
3. Write the route decision plus the rule that fired to the order record.

## Guardrails

- The agent never changes the order — it only routes and flags.
- When in doubt, route to `standard_ops`, not the highest-urgency queue.
- Keep an audit trail: `order_id`, inputs, rule/LLM decision, final route.

## Output

`{order_id, urgency, route_to, requires_approval, explanation}`
