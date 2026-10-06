import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseTicketsCsv, runEval } from "../src/eval";

const CSV_PATH = fileURLToPath(
  new URL("../../../../shared/cases/tickets.csv", import.meta.url)
);

describe("eval harness", () => {
  it("scores the classifier against labeled ground truth", () => {
    const rows = parseTicketsCsv(readFileSync(CSV_PATH, "utf8"));
    const result = runEval(rows);

    console.log(
      `eval: ${result.total} tickets, ` +
        `category ${(result.category_accuracy * 100).toFixed(0)}%, ` +
        `priority ${(result.priority_accuracy * 100).toFixed(0)}%, ` +
        `${result.rolled_back} rolled back`
    );
    for (const f of result.failures) {
      console.log(`  miss ${f.ticket_id} ${f.field}: expected ${f.expected}, got ${f.got}`);
    }

    expect(result.total).toBe(10);
    expect(result.category_accuracy).toBeGreaterThanOrEqual(0.9);
    expect(result.priority_accuracy).toBeGreaterThanOrEqual(0.8);
  });
});
