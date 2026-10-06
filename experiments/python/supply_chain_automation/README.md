# Python Supply-Chain Automation

A minimal but production-shaped automation that reads supply-chain orders, classifies urgency, and routes orders to the right queue.

## What it demonstrates

- Deterministic rules for clear cases.
- LLM augmentation for ambiguous cases via a `MockLLM` by default.
- Human-in-the-loop approval for high-value or disrupted orders.
- Unit tests that work without any API keys.

## Workflow

```mermaid
flowchart LR
    A[Read orders.csv] --> B{Clear rule match?}
    B -->|yes| C[Rule urgency]
    B -->|no| D[MockLLM assesses notes]
    C --> E[Route: standard / review / expedite]
    D --> E
    E --> F{High value or disruption?}
    F -->|yes| G[Requires approval]
    F -->|no| H[Auto-routed]
```

## Setup

```bash
cd experiments/python/supply_chain_automation
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
```

## Run

```bash
# Dry run with the mock LLM
python -m src.cli --input ../../shared/cases/orders.csv

# Use a real OpenAI model (requires OPENAI_API_KEY)
python -m src.cli --input ../../shared/cases/orders.csv --llm openai --no-dry-run
```

## Test

```bash
pytest tests/
```

## Lint

```bash
ruff check src tests
```

## Extend

- Add a new column to `Order` and update `from_row`.
- Change `_rule_urgency` to reflect your customer's logic.
- Swap `MockLLM` for `OpenAIClient` or a local open-source model.
