# 03 — Open Source vs. Closed Source

Choosing between open-source and closed-source AI tools is one of the most consequential deployment decisions an FDE makes. It is not a religious question — it is a trade-off question.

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

## Exercise

For each of the four business cases in `06_business_cases.md`, write one sentence on whether you would start with a closed-source API or an open-source model, and why.
