# 03 — Open Source vs. Closed Source

> **Learning objective:** Choose between open-source and closed-source AI tools for a real customer constraint.  
> **XP reward:** 150 XP · **Badge:** ⚖️ Architect

Choosing between open-source and closed-source AI tools is one of the most consequential deployment decisions an FDE makes. It is not a religious question — it is a trade-off question.

## 🧠 Infographic — The Source Decision Tree

```mermaid
flowchart TD
    A[Start: choose AI tool] --> B{Data can leave environment?}
    B -->|no| C[Open source / self-hosted]
    B -->|yes| D{Need frontier reasoning?}
    D -->|yes| E[Closed-source API]
    D -->|no| F{Need long-term control?}
    F -->|yes| C
    F -->|no| E
    C --> G[You own ops, cost, privacy]
    E --> H[Provider owns model, scaling, safety]
```

## 🎨 Design System / Workflow

The source selection workflow has three inputs and one clear output:

| Input | Why it matters | Typical constraint |
|-------|----------------|--------------------|
| **Data residency** | Customer data may not leave a region | Healthcare, defense, banking |
| **Capability need** | Frontier reasoning vs. domain-specific | General Q&A vs. invoice parsing |
| **Ownership need** | Fine-tuning, auditing, long-term pricing | Scale-up after pilot |

**Output:** A documented recommendation with a migration path.

## Closed source (API-first) tools

Examples: OpenAI GPT-4o, Anthropic Claude, Google Gemini, xAI Grok.

**Pros**

- Best raw capability out of the box.
- Managed infrastructure, uptime, and scaling.
- Fast to start; no GPU fleet or model maintenance.
- Safety filters and rate limits are handled by the provider.

**Cons**

- You do not control the model, the roadmap, or the pricing.
- Customer data leaves your environment.
- Vendor lock-in and unpredictable cost at scale.
- A model update can silently change behavior.

## Open source (self-hosted or fine-tuned) tools

Examples: Llama 3, Mistral, Qwen, BERT-style classifiers, local embedding models.

**Pros**

- Full control over the model, weights, and data flow.
- Can run on-premises or in a customer-managed environment.
- No per-token API costs once infrastructure exists.
- Can be fine-tuned on domain-specific data.

**Cons**

- You own uptime, scaling, patching, and monitoring.
- Smaller models may lag frontier models on general reasoning.
- Requires ML engineering time and hardware budget.
- Evaluation and safety are now your responsibility.

## How to decide

| Choose closed source when... | Choose open source when... |
|------------------------------|----------------------------|
| You need frontier reasoning and can accept API costs. | Data cannot leave the customer's environment. |
| Speed to first prototype matters more than long-term control. | The model needs to run offline or on edge hardware. |
| The use case is exploratory. | You have domain data and want to fine-tune. |
| You want the provider to handle safety and compliance guardrails. | You need deterministic, repeatable outputs you can audit. |

## A practical default for FDEs

Start with a closed-source API to prove the idea. If the pilot works and the customer cares about data residency or cost, plan a migration to an open-source or self-hosted model. The fastest way to learn is to test the concept; the hardest part is usually not the model choice, it is the workflow.

## Pick the model per workflow

Benchmark every workflow against multiple models before committing. Most enterprise teams start on Microsoft Copilot, with Claude Code and Codex close behind; for SMBs, starting with skill files is often enough.

| Model | When it wins | Watch out |
|-------|--------------|-----------|
| Claude Opus / Sonnet | Default for complex, multi-step ops work | Cost at scale |
| GPT (lower thinking settings) | Fast, cheap, good enough for many steps | Needs evals before trust |
| Open source (Llama, Mistral, Qwen, GLM, Kimi) | Data residency, offline, fine-tuning | You own ops, safety, evals |
| Grok | Browser/terminal "AI teammate" workflows | Beta, shared-computer boundaries |
| Frontier models (Fable, Astra-class) | Rarely needed for ops workflows | Cost, hype, silent upgrades |

**Note:** Many enterprises have a strict aversion to Chinese models — check before you pitch GLM, Kimi, or Qwen.

## 📊 Worked example with data

A hospital wants to triage patient messages. The legal team says **PHI cannot leave the private cloud**. The team also has 50,000 labeled messages from the past two years.

| Option | Verdict | Reason |
|--------|---------|--------|
| Closed-source API | ❌ | Violates data residency |
| Open-source fine-tuned model | ✅ | Runs on-premises, fine-tuned on domain data |

The same workflow started with a closed-source API at a SaaS company with no data-residency constraint, then migrated to a fine-tuned open-source model when token costs grew 10x at scale.

## 🏆 Quest 03 — Write a Source Decision Memo

**Reward:** 150 XP · **Badge:** ⚖️ Architect

For each of the four cases in `06_business_cases.md`, write a one-row memo:

| Case | Closed or open source? | One-sentence reason | Migration risk |
|------|------------------------|---------------------|----------------|
| Supply-chain routing | | | |
| Customer-support triage | | | |
| Invoice approval | | | |
| Compliance document review | | | |

**Acceptance criteria:**
- [ ] All four cases answered.
- [ ] Each answer references at least one constraint: data, cost, capability, or control.
- [ ] At least one case includes a migration path.
