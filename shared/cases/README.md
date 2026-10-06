# Shared Business Cases

These synthetic datasets are the common ground for the playbook and both experiments. They are deliberately small and readable so you can trace exactly what the automation does.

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

> **Note:** The `category` and `priority` columns are "answer keys" used by tests. A real production system would not have these and would instead rely on human labels or model predictions evaluated separately.
