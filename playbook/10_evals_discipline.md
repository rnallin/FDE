# 10 — The Evals Discipline

> **Learning objective:** Learn the skill that decides whose system ships — evaluation.  
> **XP reward:** 150 XP · **Badge:** 📈 Eval Engineer

## 🧠 Infographic

```mermaid
flowchart LR
    A[Write 30 questions<br/>before building] --> B[Build the thing]
    B --> C[Run 50-100 real traces]
    C --> D[Read failures by hand<br/>label in your own words]
    D --> E[Cluster into 3-4<br/>failure modes]
    E --> F[Build eval / LLM judge<br/>aligned to your labels]
    F --> G[Change ONE thing]
    G --> H[Score again]
    H --> I{Moved the number?}
    I -- yes --> J[Keep it] --> G
    I -- no --> K[Discard it] --> G
```

Evaluation is not a job — it's the discipline that decides who gets trusted with production. In the 4,894-posting dataset it appears as a responsibility in **68.5% of all AI jobs**, and **39.6%** of AI-first roles require eval skills explicitly — yet named eval tooling appears in only ~10% of postings. Companies know they need it and can't articulate it. That gap is your arbitrage.

## 🎨 Design System / Workflow

| Stage | Input | Output | The mistake people make |
|-------|-------|--------|------------------------|
| **Golden questions** | Domain knowledge | 30 questions + acceptable answers | Building first, writing evals after |
| **Trace review** | 50–100 real runs | Hand-labeled failure notes | Skimming aggregate metrics |
| **Failure taxonomy** | Labeled notes | 3–4 named failure modes | Assuming the modes you guessed |
| **Automated eval** | Taxonomy + labels | Scoring harness or LLM judge | Trusting a judge you didn't align |
| **Iterate** | Baseline score | One-change experiments | Changing five things at once |

## The method, step by step

### 1. Write 30 questions before you build anything
With the answers you would accept. These become your eval set's seed. If you can't write 30 questions a user would actually ask, you don't understand the workflow yet — go back to the human API (Module 01).

### 2. Read the failures by hand
Run 50–100 real traces. Read each failure and write down, in your own words, what went wrong. This is the highest-ROI activity in AI development (Hamel Husain) — and exactly what hiring managers like Eugene Yan screen for: data intuition.

### 3. Cluster into a failure taxonomy
Your notes will collapse into 3–4 failure modes covering most errors — and **they will not be the ones you guessed**. Name them. A taxonomy like "retrieval pulled the wrong record (12), missing input data (9), judge mis-scored format (4)" is the artifact.

### 4. Build the scorer, then distrust it
Automate the eval — our `eval.ts` is the simplest version. For an LLM judge: **align it against your own labels before trusting its verdict** (agreement rate on your hand-labeled set first).

### 5. Change one thing. Score again.
Keep only what moved the number. This is the whole loop.

## 📊 Worked example — accuracy vs. business tolerance

The claims team processes **800 documents a day**. Your field extraction gets **94% right**.

94% sounds good. It is a failure every 16 documents — and the business tolerates **1 in 500**.

So you do **not** automate the decision. You automate extraction, route low-confidence fields to a human, and **ship a queue, not an oracle**. Then you measure *minutes per claim* — not accuracy — because that is the number the budget gets renewed on.

The triage agent in this kit already encodes this: `confidence` below threshold → `rolled_back` → `manual_review`. Accuracy answers "how often is it right"; the eval discipline answers "is it right enough *for this business*, and where exactly does it fail?"

## pass^k — the reliability math nobody does

Accuracy on one run overstates real reliability. Sierra's pass^k benchmark: if a task succeeds with probability *p* per attempt, succeeding on *all of k* attempts is *p^k*. A 90% agent used 5 times in a workflow = 0.9⁵ ≈ 59% end-to-end. Multi-step agents multiply single-step error rates — design evals that score the trajectory, not just the final output.

## The evals gap is your wedge

Junior postings are **1.0% of this market**. What replaces the junior tier is proof your system works — and evals are how you produce it. Publishing one error analysis (50–100 traces, hand-labeled, taxonomy, before/after number) is a stronger portfolio artifact than any demo, because nobody reads demos.

## Materials (all free)

- [Hamel Husain — Field Guide to Evals](https://hamel.dev/blog/posts/field-guide) — error analysis first, custom trace viewers. Start here.
- [Hamel Husain — Evals FAQ](https://hamel.dev/blog/posts/evals-faq) — forty hard questions, including agentic evals.
- [Hamel Husain — LLM Judge](https://hamel.dev/blog/posts/llm-judge) — seven steps to a judge you can defend.
- [Eugene Yan — LLM Evaluators](https://eugeneyan.com/writing/llm-evaluators) — two dozen papers distilled; judge biases, alignment metrics.
- [Langfuse — Error Analysis](https://langfuse.com/blog/2025-08-29-error-analysis-to-evaluate-llm-applications) — open coding → clusters → failure taxonomy.
- [Criteria drift (paper)](https://arxiv.org/abs/2404.12272) — you cannot fix criteria before seeing outputs.
- [DeepLearning.AI — Evaluating AI Agents](https://www.deeplearning.ai/courses/evaluating-ai-agents) — evaluating trajectories, not outputs.
- [Sierra — Benchmarking AI Agents](https://sierra.ai/blog/benchmarking-ai-agents) — pass^k reliability math.

## 🏆 Quest 10 — Your First Error Analysis

**Reward:** 150 XP · **Badge:** 📈 Eval Engineer

1. Run `npm run eval` in `experiments/typescript/customer_triage_agent` — note the failure report (you should see the TIC-109 miss).
2. Write the failure taxonomy in your own words: for each miss, what *kind* of failure is it?
3. Write 10 new "golden questions" for the triage agent — tickets a user would actually send, with the category/priority you'd accept.
4. Fill in `../reports/template_error_analysis.md` for the classifier.

**Acceptance criteria:**
- [ ] A named failure taxonomy with counts (not "it was wrong" — *how* it was wrong).
- [ ] 10 golden questions with acceptable answers, written before any fix.
- [ ] A stated decision: fix, add a human gate, or accept the miss — with the business tolerance reasoning.

## 🔗 Connections

- `playbook/05_putting_it_into_practice.md` — where evals sit in the engagement loop.
- `experiments/typescript/customer_triage_agent/src/eval.ts` — the harness this module generalizes.
- `reports/template_error_analysis.md` — the write-up structure.
- `playbook/resources.md` — all 43 resources from the source guide, organized by path.
