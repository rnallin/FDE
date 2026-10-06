# 05 — How to Start Putting This Into Practice

The FDE workflow is a loop, not a checklist. Each cycle teaches you something about the customer, the data, and what the automation can safely own.

## The pilot loop

### 1. Pick one painful, repeatable flow
Choose a process that passes the three tests from `01_find_work_worth_automating.md` and has a clear owner who cares about the outcome.

### 2. Automate with tools you already run
Start with the cheapest tool that can do the job. If a spreadsheet formula or an if-this-then-that flow handles it, use that. Add AI only when the deterministic approach breaks.

### 3. Measure the outcome
Tie every deployment to a number it should move. Examples:

- Time per ticket reduced from 12 minutes to 3 minutes.
- Invoice errors caught before payment.
- Orders flagged for expedite within 1 hour of receipt.

### 4. Govern from day one
Set approval gates, logging, and kill switches before you expand scope. The first user should trust the system enough to ignore it.

### 5. Iterate
Run the loop again. Expand scope only after the current automation is reliable and measurable.

## The 80/20 rule for FDE pilots

- 80% of the value usually comes from 20% of the workflow. Find that 20% first.
- 80% of the risk comes from the 20% of edge cases where the automation can make an expensive mistake. Identify those before you ship.
- 80% of adoption comes from making the human's job easier, not from eliminating the human.

## What to ship in week one

A useful week-one deliverable is often not a full agent. It is a dashboard, a daily report, or a classification preview. It proves value, surfaces edge cases, and gives the customer something concrete to react to.

## Common anti-patterns

- **Boiling the ocean.** Automating an entire department at once. Pick one flow.
- **Tool-first thinking.** Buying an agent platform before understanding the work.
- **Ignoring the exception path.** Every automation has a fallback. Define it early.
- **Forgetting the user.** If the person doing the work does not trust the output, the automation will be ignored.

## Exercise

For the supply-chain orders in `../shared/cases/orders.csv`, design a one-week pilot. What is the single number it should improve? Which orders can be routed automatically, and which need a human? Write a one-page pilot brief.
