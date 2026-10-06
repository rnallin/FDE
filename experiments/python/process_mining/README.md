# Python Process Mining

A mini "process mining" tool that reads a mined process CSV and computes the metrics an FDE needs for an audit: real step count, loop edges, bucket distribution, straight-through rate, and where human time goes.

## What it demonstrates

- Turning process-mining output into audit numbers (the Varick "Audit" phase).
- Detecting loops that humans don't see in their own process.
- Measuring how much time is actually spent in human vs. automatable steps.

## Workflow

```mermaid
flowchart LR
    A[Load mined process CSV] --> B[Find loop edges]
    B --> C[Summarize by 4-bucket label]
    C --> D[Compute straight-through rate]
    D --> E[Rank human time sinks]
    E --> F[Report to CRO / CFO]
```

## Setup

```bash
cd experiments/python/process_mining
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
```

## Run

```bash
python -m src.cli --input ../../shared/cases/quote_process.csv
```

Expected output highlights:

- `total_steps`: 20
- `loop_edges`: 7
- `straight_through_rate`: 70%
- `top_time_sinks`: Negotiate terms (2,880 min) leads the human steps

## Test

```bash
pytest tests/
```

## Extend

- Read real process-mining output from a CRM export.
- Add bucket suggestions for steps where `owner` is a system but `bucket` is `human`.
- Emit a CSV that a process owner can review and correct.
