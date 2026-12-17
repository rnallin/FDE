# 11 — The Enterprise Tier: Deploying Inside Legacy Networks

> **Learning objective:** Know the fifteen systems that prove you can deploy, secure, and prove ROI when AI hits a legacy enterprise network — and map each one to what this kit already teaches.  
> **XP reward:** 200 XP · **Badge:** 🏛️ Enterprise Architect

Everything so far assumed an SMB-shaped customer: CSVs, a Cloudflare Worker, a Slack approval. Enterprise buyers add a harder exam — identity, data residency, legacy systems of record, and procurement teams that want the ROI in writing. A widely shared FDE curriculum (Suraj Sharma, Oct 2026) lists fifteen builds that answer that exam. This module maps all fifteen to the kit, so you can see what you already have and what Phase 2 of the [extra challenges](08_extra_challenges.md) adds.

## 🧠 Infographic — The Five Layers

```mermaid
flowchart TD
    subgraph L1["1 · Identity & Access"]
      A["SSO & RBAC bridge"]
      B["Permission-filtered retrieval"]
      C["PII redaction proxy"]
    end
    subgraph L2["2 · Data & Systems of Record"]
      D["Legacy ETL & OCR ingestor"]
      E["MCP gateway to legacy systems"]
      F["Edge inference node"]
    end
    subgraph L3["3 · Deployment & Resilience"]
      G["Air-gapped deploy pipeline"]
      H["Chaos & failover suite"]
    end
    subgraph L4["4 · Trust & Operations"]
      I["Durable HITL approval gate"]
      J["Eval harness on customer data"]
      K["Self-serve admin & runbook portal"]
    end
    subgraph L5["5 · Commercial Proof"]
      L["Cost attribution engine"]
      M["ROI dashboard"]
      N["Discovery → SOW translator"]
      O["Published case studies"]
    end
    L1 --> L2 --> L3 --> L4 --> L5
```

## 🎨 Design System / Workflow

| Layer | Enterprise question | Kit answer today | Phase 2 upgrade |
|-------|--------------------|------------------|-----------------|
| Identity & Access | "Who can see what, and can you prove it?" | Blast-radius gates (Module 02) | Challenge 8 — permission-scoped triage; Challenge 9 — PII proxy |
| Data & Systems of Record | "Can your agent touch our 15-year-old SAP?" | Systems-of-record mining (Module 01) | Design memo (Quest 11) |
| Deployment & Resilience | "Does it survive our network?" | Data-residency trade-offs (Module 03) | Challenge 11 — chaos harness |
| Trust & Operations | "Who is accountable when it acts?" | Approval gate + rollback (triage agent) | Challenge 10 — durable approvals |
| Commercial Proof | "What did we get for the money?" | Baselines (Module 05), evals (Module 10), audit template | Challenge 12 — ROI attribution; Challenge 13 — SOW brief |

## What changes at the enterprise tier

| Dimension | SMB pilot (Modules 00–06) | Enterprise engagement (this module) |
|-----------|---------------------------|--------------------------------------|
| Identity | Trust the user who ran the tool | SSO/SAML/OIDC + SCIM; every query carries a role |
| Data | Clean CSV you were handed | Ten years of scanned PDFs and a schema nobody documented |
| Deployment | Your cloud, your keys | Their VPC, possibly zero egress; Terraform/Helm or nothing ships |
| Approval | A Slack message is enough | Approval is a legal record — it must survive a redeploy |
| Proof | "It works on my test set" | Eval on *their* historical data, cost per department, signed SOW |

## The fifteen builds — coverage map

| # | Build | Why it closes the deal | Where this kit covers it | Status |
|---|-------|------------------------|--------------------------|--------|
| 1 | Enterprise SSO & RBAC bridge (Okta/Azure AD, SAML/OIDC, SCIM, row-level scoping) | No single sign-on and strict data isolation means no enterprise contract | Module 02 scope gate | Challenge 8 builds a scoped version |
| 2 | Air-gapped deployment pipeline (Terraform/Helm into customer VPC, zero egress) | Banks and governments don't let your AI talk to the public cloud | Module 03 self-hosting trade-offs | Design memo (Quest 11) |
| 3 | Legacy ETL & OCR ingestor (scanned PDFs → queryable store) | Enterprise AI starves without clean data | Case 6 intake normalization | Partial — extend with messy inputs |
| 4 | Permission-filtered RAG (retrieval enforces user clearance) | An AI that leaks restricted docs is a breach of contract | Module 02 blast radius | Challenge 8 |
| 5 | Legacy MCP gateway (LLM queries/writes SAP or Oracle without raw credentials) | Agents are useless if they can't touch systems of record | `resources.md` MCP links | Design memo (Quest 11) |
| 6 | PII redaction & unmasking proxy (swap PII for UUIDs pre-model, restore post, audit log) | One PII token to an external API kills the deal | — | Challenge 9 |
| 7 | Durable HITL approval gate (workflow pauses, Slack approval, resumes on click) | Enterprises adopt AI only when a human stays legally accountable | Triage agent approval — but in-memory | Challenge 10 makes it durable |
| 8 | On-prem edge inference node (quantized 8B on a customer GPU) | Sometimes the data is too hot to move | Module 03 open-source path | Design memo (Quest 11) |
| 9 | Customer health & ROI dashboard (time saved, tasks automated, spend per department) | Unquantified ROI means churn at renewal | Module 05 baselines + Challenge 4 | Challenge 12 adds attribution |
| 10 | Customer data eval harness (100 real historical tickets before go-live) | Generic benchmarks don't close deals — proof on their messy data does | Module 10 + `src/eval.ts` | ✅ Covered |
| 11 | Discovery → SOW translator (interviews → scoped 4-week plan + architecture) | FDEs translate revenue (Sales) into reality (Engineering) | Modules 01 + 05 | Challenge 13 |
| 12 | Self-serve admin & runbook portal (customer IT manages prompts, logs, configs) | Your leverage is how little they need you day-to-day | `shared/skill_files/` (config-as-docs) | Design memo (Quest 11) |
| 13 | Chaos & failover suite (simulate network drops and API timeouts in their VPC) | Customer networks are unpredictable; your stack must heal itself | — | Challenge 11 |
| 14 | Multi-tenant cost attribution (inference spend per customer/department/feature) | Finance demands budget visibility and zero surprise bills | `resources.md` LiteLLM link | Challenge 12 |
| 15 | Public deployment case studies (3 published teardowns) | Proof of surviving enterprise complexity gets you hired | Module 09 + `reports/template_audit.md` | ✅ Covered |

## Build order: follow the deal blocker

Do not build fifteen systems. The engagement tells you which layer blocks the signature:

- **Security review stalled?** Build layer 1 first — identity and PII are procurement gates, not features.
- **"Our data is a mess"?** Layer 2 — an ingestor on their ugliest documents is the demo that lands.
- **Legal won't sign?** Layer 4 — a durable approval record and an eval on their tickets answer liability.
- **Renewal risk?** Layer 5 — the ROI dashboard and cost attribution exist for the meeting where budgets get cut.

## 📊 Worked example — the triage agent, enterprise-graded

Push `../experiments/typescript/customer_triage_agent/` through the five layers:

| Layer | SMB version (today) | Enterprise version (Phase 2) |
|-------|---------------------|------------------------------|
| Identity | Anyone can POST a ticket | `x-user-role` + `x-user-department` headers enforce clearance (C8) |
| Privacy | Raw body classified and stored | PII swapped for UUIDs before `classify`, audit entry written (C9) |
| Durability | `approvalStore` is an in-memory `Map` — lost on redeploy | Approvals in D1 with expiry and idempotent decisions (C10) |
| Resilience | Slack webhook failure throws | Chaos flag proves graceful degradation to `manual_review` (C11) |
| Commercial | "It classifies tickets" | Minutes saved + spend per department in a renewal report (C12) |

Same agent, same classifier — the enterprise tier is a wrapper of accountability around a core you already built.

## 🏆 Quest 11 — The Enterprise Gap Memo

**Reward:** 200 XP · **Badge:** 🏛️ Enterprise Architect

Pick one case from `06_business_cases.md` and write a gap memo for an enterprise buyer:

1. **Rank the three builds** the deal needs first, in order, from the fifteen above.
2. **Justify each choice** in the buyer's words — compliance, legal, or finance — not engineering words.
3. **Sketch one infra build** that has no dedicated challenge (air-gapped deploy, MCP gateway, edge inference node, or self-serve portal) as a mermaid diagram plus five lines on the threat it answers.
4. **Name the proof artifact** you would show at renewal (dashboard number, eval report, or audit log).

**Acceptance criteria:**
- [ ] Three builds ranked, each tied to a named stakeholder's objection.
- [ ] One mermaid sketch of an infra build with its threat model.
- [ ] A renewal artifact named with the exact metric it shows.

## 🔗 Connections

- `playbook/08_extra_challenges.md` — Phase 2 challenges 8–13 implement the gap column.
- `playbook/10_evals_discipline.md` — build #10's eval harness is already the kit's deepest module.
- `playbook/09_market_research.md` — builds #11 and #15 are your portfolio and your pitch.
- `playbook/resources.md` — enterprise-tier reading list (SCIM, Presidio, Workflows, Toxiproxy).
