---
name: ap-invoice-triage
description: Triage an incoming accounts-payable invoice against the system of record. Use when a human or agent needs to decide whether an invoice can be paid automatically, needs review, or must be rejected.
---

# AP Invoice Triage

When this skill runs, the input is an invoice (PDF, email, or parsed record) plus access to the systems of record.

## Steps

1. Pull the invoice's PO number. Look it up in the ERP (NetSuite/Dynamics). If there is no PO, flag `no_po` and stop.
2. Compare invoice amount to the PO amount. A mismatch above 2% routes to `human_review`; below it, continue.
3. Check the vendor against the vendor master. Unknown vendors go to `human_review`.
4. Check for a duplicate invoice (same vendor, same amount, within 30 days). Duplicates are rejected, not paid.
5. If all checks pass, mark `auto_pay` and write the decision back to the ERP.

## Guardrails

- Never pay above the PO amount without `human_review`.
- Log every decision with the rule that fired — the AP team will audit it.
- If the ERP is unreachable, hold the invoice rather than guessing.

## Output

`{invoice_id, decision: auto_pay | human_review | reject, reason, rule_fired}`
