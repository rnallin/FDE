# Resources — Curated Library

> All free. Organized by the four AI-engineer paths from the "How to Become an AI Engineer in 2026" guide (4,894 job postings analyzed). **★ = most relevant to the FDE path.**

## Path 4 — Forward-Deployed / AI Product Engineer ★ start here

- [Kevin Bai (ex-Palantir, Anthropic) — the canonical FDE talk](https://www.youtube.com/watch?v=KwhgfwOSToQ) ★
- [Ramp's Leo Mehr on scoping — and automating scoping](https://www.youtube.com/watch?v=ITMXwI6QL6A) ★
- [Sierra — Benchmarking AI Agents](https://sierra.ai/blog/benchmarking-ai-agents) — pass^k: accuracy halves on repeated runs ★
- [Anthropic — Writing Tools for Agents](https://www.anthropic.com/engineering/writing-tools-for-agents) — namespacing, semantic IDs, token budgets ★
- [Build an MCP server, end to end](https://modelcontextprotocol.io/docs/develop/build-server) — MCP mentions in postings: 8.0%→13.0% ★
- [Anthropic — Code Execution with MCP](https://www.anthropic.com/engineering/code-execution-with-mcp) — Drive→Salesforce flow, 150k tokens to 2k ★
- [Palantir — Ontology System](https://www.palantir.com/docs/foundry/architecture-center/ontology-system) — modeling a business into executable objects and actions ★

## Path 1 — LLM Application Engineer (25.6% of the market is RAG)

- [applied-llms.org](https://applied-llms.org) — six practitioners on what breaks in production; densest page on this list ★
- [Anthropic — Contextual Retrieval](https://www.anthropic.com/engineering/contextual-retrieval) — context in chunks, BM25, rerank; failures 5.7%→1.9% ★
- [Anthropic — Building Effective Agents](https://www.anthropic.com/engineering/building-effective-agents) — five composable patterns + the case against frameworks ★
- [Anthropic — Context Engineering for AI Agents](https://www.anthropic.com/engineering/effective-context-engineering-for-ai-agents) — context as a budget ★
- [Jason Liu — Systematically Improving RAG](https://jxnl.co/writing/2025/01/24/systematically-improving-rag-applications) — synthetic eval sets, query segmentation ★
- [Manus — Context Engineering Lessons](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus) — KV cache economics, filesystem as memory
- [Chroma — Evaluating Chunking](https://www.trychroma.com/research/evaluating-chunking) — replaces chunk-size folklore with a reproducible benchmark

## Path 2 — AI Platform Engineer (24.5% — gateway, not CUDA)

- [Tensor Economics — LLM Inference from First Principles](https://www.tensoreconomics.com/p/llm-inference-economics-from-first) — cost per token; batching is the lever
- [LiteLLM — Cost Tracking](https://docs.litellm.ai/docs/proxy/cost_tracking) — per-key/team/user spend attribution
- [Envoy AI Gateway — Capabilities](https://aigateway.envoyproxy.io/docs/capabilities) — token rate limits, failover, model virtualization
- [Anthropic — Prompt Caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching) — 0.1x read pricing; biggest single cost lever
- [NVIDIA — LLM Benchmarking Fundamentals](https://developer.nvidia.com/blog/llm-benchmarking-fundamental-concepts) — TTFT, ITL, throughput
- [Modal — LLM Almanac Advisor](https://modal.com/llm-almanac/advisor) — open H100 data across vLLM/SGLang/TRT-LLM
- [vLLM — Anatomy of vLLM](https://vllm.ai/blog/2025-09-05-anatomy-of-vllm) — scheduler, KV blocks, chunked prefill (for the ~2.5% who self-host)

## Path 3 — ML / Model Engineer (1.2% and shrinking — know it exists, don't start here)

- [Stanford CS336](https://cs336.stanford.edu) — tokenizers to kernels to scaling laws, free
- [karpathy/nanochat](https://github.com/karpathy/nanochat) — full pipeline in readable code, ~$48 compute
- [Hugging Face — Smol Training Playbook](https://huggingface.co/spaces/HuggingFaceTB/smol-training-playbook) — real ablation logs and failed runs
- [Unsloth — RL/GRPO Guide](https://unsloth.ai/docs/get-started/reinforcement-learning-rl-guide) — runs on 5GB VRAM
- [TRL — GRPO Trainer docs](https://huggingface.co/docs/trl/en/grpo_trainer)
- [Sebastian Raschka — State of LLM Reasoning Training](https://magazine.sebastianraschka.com/p/the-state-of-llm-reasoning-model-training)
- [QLoRA paper](https://arxiv.org/abs/2305.14314) — still the default fine-tuning technique

## The fifth thing — Evals (68.5% of all jobs; do this regardless of path)

- [Hamel Husain — Field Guide](https://hamel.dev/blog/posts/field-guide) ★ start here
- [Hamel Husain — Evals FAQ](https://hamel.dev/blog/posts/evals-faq) ★
- [Hamel Husain — Building an LLM Judge](https://hamel.dev/blog/posts/llm-judge) ★
- [Eugene Yan — LLM Evaluators](https://eugeneyan.com/writing/llm-evaluators)
- [Langfuse — Error Analysis](https://langfuse.com/blog/2025-08-29-error-analysis-to-evaluate-llm-applications)
- [Criteria drift (arxiv)](https://arxiv.org/abs/2404.12272)
- [DeepLearning.AI — Evaluating AI Agents](https://www.deeplearning.ai/courses/evaluating-ai-agents)

## Breaking in (junior postings are 1.0% of this market)

- [aijobs.net](https://aijobs.net) — 48,000 listings, exports CSV/JSON — script it
- [hnhiring.com](https://hnhiring.com) — monthly HN thread indexed
- [Wellfound — AI Engineer](https://wellfound.com/role/ai-engineer) — 4,500 roles, salary on the listing
- [Mercor — software engineers](https://www.mercor.com/experts/software-engineers) — eval/RL-environment contracts, $40–$200/hr (paid reps, not a career)
- [Surge — coding evaluation engineer](https://surgehq.ai/careers/software-engineer-coding-evaluation-training-data) — $250k, apply with a take-home
- [Gray Swan Arena](https://app.grayswan.ai/arena) — red-teaming; $500k paid out, 100+ placed
- [vLLM contribute](https://github.com/vllm-project/vllm/contribute) — 40+ curated first issues
- [Algora bounties](https://algora.io/bounties) — $500–$3,500, used as trial hiring

## Enterprise tier (Module 11 builds)

- [SCIM 2.0 — RFC 7644](https://www.rfc-editor.org/rfc/rfc7644) + [Okta OIDC/OAuth guides](https://developer.okta.com/docs/guides/) — the identity half of build #1
- [Microsoft Presidio](https://microsoft.github.io/presidio/) — open-source PII detection and redaction for build #6
- [Cloudflare Workflows](https://developers.cloudflare.com/workflows/) — durable, resumable approval gates for build #7 on the kit's existing stack
- [Temporal — Durable Execution](https://docs.temporal.io/temporal-workflows) — the general version of the same pattern
- [Toxiproxy](https://github.com/Shopify/toxiproxy) — network-failure primitives for build #13's chaos suite
- [Open Data Discovery / OCRmyPDF](https://github.com/ocrmypdf/OCRmyPDF) — the cheapest start on build #3's scanned-PDF ingestor
- MCP, vLLM, and LiteLLM cost tracking are already linked in Paths 4 and 2 — they serve builds #5, #8, and #14

## Source dataset

- [Alexey Grigorev — AI Engineering Field Guide](https://github.com/alexeygrigorev/ai-engineering-field-guide) — the 4,894-posting dataset behind the numbers quoted across this playbook.
