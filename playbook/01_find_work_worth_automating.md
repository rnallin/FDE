# 01 — How to Find the Work Worth Automating

The biggest mistake in AI automation is starting with the tool. The right place to start is the work.

## Follow the human glue

The best automation targets are the tasks that keep people busy but do not keep them engaged. Reid McConkey, a builder in this space, describes it as "follow the human glue":

- Where do people copy and paste between systems?
- Where do they re-key data nobody owns?
- Where do handoffs happen in chat, email, or spreadsheets?

These are the places where automation pays off fastest, because the work is already defined by the existing process.

## The task audit

For one normal week, have each person list:

- The recurring tasks they do.
- How long each takes.
- How often it happens.
- How annoying it is.

You are not looking for the hardest work. You are looking for the most boring work that follows a pattern.

## The three tests

Run each candidate task through these filters.

### 1. Repetitive
The same shape of work happens daily or weekly. Example: "Review every invoice over $5,000 and flag it for approval."

### 2. Rule-shaped
An experienced person could write the logic down on one page, including the exceptions. If the answer is always "it depends on context and judgment," it is usually a bad first target.

### 3. High-volume
Saving five minutes per instance adds up to hours per week. If it only happens once a month, the payoff is usually too small.

### Bonus test: Low blast radius
If the automation gets it wrong, can you spot and undo the mistake cheaply? Start where the cost of a wrong answer is small.

## Deterministic vs. AI-shaped work

Not every automation needs AI.

- **Deterministic work** — same input always produces same output. Use if-this-then-that tools like n8n, Make, or Zapier. They are cheaper, faster, and easier to debug.
- **Judgment-shaped work** — the output depends on context, language, or fuzzy signals. This is where LLMs and agents can help. Examples: classifying the urgency of an email, summarizing a contract, or drafting a first response to a support ticket.

A good rule of thumb: use the least intelligent tool that can do the job. Add AI only when the cheaper deterministic approach breaks down.

## Exercise

Open `../shared/cases/orders.csv` and `../shared/cases/tickets.csv`. For each row, ask: is this decision deterministic or judgment-shaped? Which columns would a rule need? Which columns need a model to read?
