# Shared Business Cases

These synthetic datasets are the common ground for the playbook and both experiments. They are deliberately small and readable so you can trace exactly what the automation does.

## Scenario context

The two datasets belong to the same fictional company:

- **GlobalFlow Logistics** receives `orders.csv` every morning and needs to decide which orders require expedited shipping.
- **SaaS Support Co.** receives `tickets.csv` through email, chat, and web forms and needs to triage every ticket to the right team.

You can use these datasets to practice the FDE workflow: discover the pain, build a rule, add an LLM where needed, and keep a human in the loop.

## `orders.csv`

A snapshot of supply-chain orders. Columns:

| Column | Meaning |
|--------|---------|
| `order_id` | Unique order identifier |
| `customer` | Customer name |
| `region` | Destination region |
| `product_category` | Category of product ordered |
| `quantity` | Units ordered |
| `value_usd` | Order value in USD |
| `order_date` | When the order was placed (YYYY-MM-DD) |
| `delivery_date` | Requested delivery date (YYYY-MM-DD) |
| `disruption_flag` | `yes` if a known supply disruption affects this category |
| `notes` | Free-text context that a human or LLM can read |

### Example query for learning

> How many orders have `disruption_flag = yes` and a `value_usd` above $20,000?  
> Answer: ORD-002 and ORD-008.

## `tickets.csv`

A snapshot of customer-support tickets. Columns:

| Column | Meaning |
|--------|---------|
| `ticket_id` | Unique ticket identifier |
| `channel` | Where the ticket arrived (email, chat, web) |
| `subject` | Short subject line |
| `body` | Full message text |
| `category` | Ground-truth category for validation |
| `priority` | Ground-truth priority for validation |

### Example query for learning

> Which tickets are `technical_issue` with `high` priority?  
> Answer: TIC-105 and TIC-108.

> **Note:** The `category` and `priority` columns are "answer keys" used by tests. A real production system would not have these and would instead rely on human labels or model predictions evaluated separately.

## `quote_process.csv`

A process-mined snapshot of a quote-to-cash workflow — the kind of output a process-mining agent produces from CRM history. Columns:

| Column | Meaning |
|--------|---------|
| `step_id` | Order of the step in the real process |
| `step_name` | What the step does |
| `system` | Where the step lives (Salesforce, Email, ERP...) |
| `owner` | Who or what performs the step |
| `typical_time_minutes` | How long the step takes on average |
| `loops_back_to` | `step_id` it sends work back to, if it loops |
| `bucket` | Suggested 4-bucket label: `delete`, `plain_code`, `agent`, `human` |

### Example query for learning

> Which steps loop back, and to where?  
> Answer: Steps 4, 6, 10, 11, 12, 14, and 18 loop — 7 loops, matching the "20 steps, 7 loops" quote-process example.

> How many steps are marked for deletion rather than optimization?  
> Answer: Step 20 (post-mortem status meeting).

## `ap_invoices.csv`

Accounts-payable invoices for a mid-size company (Forward's accounting audit pack). 46 rows; the labels come from how each scenario was generated, not from running the rules. Columns:

| Column | Meaning |
|--------|---------|
| `invoice_id`, `vendor_id`, `vendor_name` | Invoice and vendor |
| `vendor_in_master` | `yes` if the vendor is in the approved vendor master |
| `po_number`, `po_amount_brl` | Purchase order (empty when there is none) |
| `invoice_amount_brl`, `issue_date`, `due_date` | Invoice values (ISO-8601 dates) |
| `expected_decision` | `auto_pay`, `human_review` or `reject` |
| `expected_rule` | `all_checks_passed`, `no_po`, `amount_mismatch`, `unknown_vendor` or `duplicate` |

Rules, in order: no PO → amount gap above 2% → vendor not in master → same vendor and amount within 30 days (duplicate) → auto pay. Mix: 26 auto pay (including an exactly-2% gap and near-duplicates 40 days apart), 6 without PO, 6 amount mismatches, 4 unknown vendors, 4 duplicates.

### Example query for learning

> What share of invoices could be paid without a human touching them?  
> Answer: 30 of 46 (26 auto pay + 4 duplicates rejected by rule) — about 65%.

## `sales_calls/`

Three short synthetic sales-call transcripts in Portuguese (two plain text, one WebVTT) plus `labels.json`, the reference labels from the rubric in `plugin/skills/sales-call-audit/references/rubrics.md`: the SPIN type of each rep question, MEDDPICC 0–2 per element, and whether a dated next step was agreed. Names and e-mails are fictitious and exist so tests can check that PII is redacted before any model call.

- `call-01.txt`: discovery with implication and need questions, economic buyer confirmed, dated next step.
- `call-02.txt`: a pitch-first call, with situation questions only and no next step.
- `call-03.vtt`: talk share by duration, with a quantified pain and named alternatives.

```bash
python3 plugin/skills/sales-call-audit/scripts/talk_metrics.py metrics shared/cases/sales_calls/call-03.vtt --rep AE-1
python3 plugin/skills/sales-call-audit/scripts/talk_metrics.py count shared/cases/sales_calls/labels.json
```

## How to extend these cases

1. Open the CSV in a spreadsheet or with Python/pandas.
2. Add 5 new rows that represent a new edge case (e.g., a perishable order with no disruption but a 1-day lead time).
3. Re-run the matching experiment.
4. Check if the rule or classifier still behaves correctly.
