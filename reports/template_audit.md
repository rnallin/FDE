# FDE Audit Report — <Process Name>

> **Client / team:** <who owns this process>  
> **Auditor:** <your name>  
> **Date:** <date> · **Engagement phase:** Audit (week 1–4)  
> **Status:** Draft | Reviewed | Approved for build

Use this template to document one real process before building anything. An FDE who can write this document — with real numbers, real exceptions, and real quotes — is already ahead of most candidates. Fill in every `<>`. Delete guidance in `>` blocks when done.

---

## 1. Executive summary

> 3 sentences max. What the process does, what it costs today, what the first automation would buy. This is the paragraph a CFO reads.

<example: "Quote-to-cash for <team> is a 20-step process management believes is 7 steps. It takes ~24 days end-to-end and loops back for rework 61% of the time. Automating the 4 quote-generation steps with a sidekick agent is estimated to save ~9 hours per quote and cut cycle time to ~14 days.">

## 2. The process as people describe it

> Record the *stated* process first — what management and the SOP say. It is almost always wrong, and the gap between this and §3 is your headline finding.

- Stated step count: <>
- Stated cycle time: <>
- Stated owner: <>
- Source of this version: <SOP doc / manager interview / slide deck>

## 3. The process as it actually happens

> The mined/mapped reality. Interview the person doing the work (human API), then verify against the systems of record. List every step including the invisible ones: Slack pings, re-keyed data, "quick checks" that take an hour.

### 3.1 Step map

| # | Step | System | Owner | Typical time | Loops back to | Bucket |
|---|------|--------|-------|--------------|---------------|--------|
| 1 | <step name> | <system> | <person/role> | <min/hrs> | <step # or —> | delete / code / agent / human |
| 2 | | | | | | |
| … | | | | | | |

- Real step count: <>
- Loop edges: <>
- Steps only visible in interview (not in any system): <>

### 3.2 Exceptions and loop paths

> Every place work bounces backward — legal sends it back, data is missing, approval stalls. This is where cycle time actually lives.

| Trigger | Sent from → to | How often | Time lost per occurrence |
|---------|----------------|-----------|--------------------------|
| <> | <> | <> | <> |

### 3.3 Quotes from the human API

> Verbatim lines from interviews. They sell the problem better than any metric.

- "<>"
- "<>"

## 4. Systems of record inventory

| System | Holds | Authoritative for | Access mode | Notes |
|--------|-------|-------------------|-------------|-------|
| <> | <> | <> | API / UI only / export | <> |

- When two systems disagree, which wins? <>
- What critical context lives *outside* all systems (Slack, email, spreadsheets, someone's head)? <>

## 5. Baseline KPIs (before)

> Measure in the customer's numbers. No estimates if you can pull real data; if you must estimate, mark it with `~`.

| Metric | Baseline | Measurement method |
|--------|----------|--------------------|
| Process steps | <> | mined map (§3.1) |
| Cycle time | <> | <> |
| Exception loops per item | <> | <> |
| Straight-through rate | <> | <> |
| Cost per unit ($/invoice, $/ticket…) | <> | <> |
| Error/rework rate | <> | <> |

## 6. Value buckets and buyer

> Match the value to the person who signs. CFO → cost savings; CHRO → speed/onboarding; CRO → cycle time & win rate; anyone → risk reduced.

| Bucket | This process | Who cares most |
|--------|--------------|----------------|
| Cost savings | <> | <> |
| Revenue uplift | <> | <> |
| Risk mitigation | <> | <> |

## 7. The 4-bucket sort (proposal)

> Your recommendation for the redesigned process. Keep humans where the cost of error is high or judgment is the job.

- **Delete (remove entirely):** <step #s + why>
- **Plain code (deterministic if/then):** <>
- **Agent (judgment + historical data exists):** <>
- **Human (must stay — approval, negotiation, signing, payment):** <>

Redesigned step count: <> (from <>)

## 8. First deployment — smallest useful action

> Not the whole vision — the first shippable thing that proves value in weeks, not months.

- What it automates: <>
- Sidekick or background agent: <>
- Lives inside which system of record: <>
- Approval gates / rollback path: <>
- The single metric it should move: <>

## 9. Evals plan

> How you'll prove it works before the customer trusts it.

| Eval | Cases | Pass criterion |
|------|-------|----------------|
| <> | <n representative inputs incl. ugly ones> | e.g., ≥85% pass, no high-severity misses |

Failure categories to watch: <>

## 10. Risks and anti-patterns to avoid

- <> <e.g., "Do not propose migrating off NetSuite — client spent $5M/5yrs on it">
- <>

## 11. Measurement checkpoints

| Checkpoint | Compare | Expected signal |
|------------|---------|-----------------|
| 3 months | baseline (§5) vs. live | <> |
| 6 months | baseline vs. live | <> |

---

### Appendix — interview notes, raw exports, artifacts

<> <paste or link: interview transcript, CRM export, Slack thread screenshots, the .SKILL.md you drafted>
