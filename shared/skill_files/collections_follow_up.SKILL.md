---
name: collections-follow-up
description: Decide whether to send a payment reminder for an overdue invoice, and draft it. Use for collections workflows where tone and timing matter more than rigid rules.
---

# Collections Follow-Up

Input is an overdue invoice record plus the customer's history in the CRM.

## Steps

1. Read the invoice's age (days past due) and amount from the ERP.
2. Look up the customer in the CRM: payment history, contract value, open tickets, and who owns the relationship.
3. Pick the tier:
   - **Soft** (1–15 days overdue, good history): friendly reminder, account executive CC'd.
   - **Firm** (16–45 days): direct payment request to AP contact.
   - **Escalation** (45+ days or disputed): route to `human` — a human calls; the agent only drafts the brief.
4. Draft the email in the customer's language using CRM context.
5. Send through the CRM so it is logged on the account record — never from a personal inbox.

## Guardrails

- Never threaten or imply legal action — escalation is a human call.
- If the customer has an open support ticket, hold the reminder and flag it.
- Don't send more than one reminder per 7 days to the same account.

## Output

`{invoice_id, tier: soft | firm | human, draft_email, send_at}`
