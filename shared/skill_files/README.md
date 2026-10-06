# Shared Skill Files

Agent skill files (`.SKILL.md`) — reusable instructions that tell an agent how to perform a specific workflow inside a customer's systems of record. This is how SMBs start with agentic work: not a custom platform, but a skill file that an existing agent reads.

## The idea

An FDE doesn't always build a new system. Often the fastest path is a skill file that:

- Names the workflow and when to trigger it.
- Lists the steps in the order a human would follow.
- Encodes the guardrails a human would apply ("never pay above PO without review").
- Defines the output shape so results can be audited.

## Files

- `ap_invoice_triage.SKILL.md` — triage an AP invoice: PO match, vendor check, duplicate check.
- `collections_follow_up.SKILL.md` — tier a collections reminder: soft, firm, or human escalation.
- `supply_chain_router.SKILL.md` — route orders; the agent only acts where the deterministic rules are unsure.

## How to use them

1. Point an agent (Claude, an internal agent platform, or your own harness) at the skill file and the input record.
2. Compare the agent's decision against the rule path in the file — that diff is your eval.
3. Rewrite the file when the process changes; the skill file *is* the documentation.

## Exercise

Take a workflow you know. Write a `.SKILL.md` for it: trigger, steps, guardrails, output. Then run an agent against it and grade the output. See Challenge 6 in `playbook/08_extra_challenges.md`.
