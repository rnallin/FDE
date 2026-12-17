# Error Analysis — <system name>

**Date:** · **Author:** · **Baseline score:** <metric before any fix>

## Setup

- Traces reviewed: N real runs (not synthetic)
- Eval set: where the cases came from and why they represent the real distribution
- Metric: pass rate / accuracy — and the business tolerance (e.g., "1 failure per 500 documents")
- Method: hand-label every failure in your own words before clustering

## Failure taxonomy

| # | Failure mode (your own words) | Count | Example trace | Severity |
|---|-------------------------------|-------|---------------|----------|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

The taxonomy should cover most errors in 3–4 named modes — and it will not be the modes you guessed.

## Iterations — one change at a time

| Change | Score before | Score after | Kept? |
|--------|--------------|-------------|-------|
| | | | |

## Decision

Fix / add a human gate / accept the miss — with the business-tolerance reasoning (what does one failure cost, and what does the fix cost?).

## Remaining risks

- Failure modes you saw but did not fix, and why.
- Failure modes you suspect but did not observe — the eval set's blind spots.
