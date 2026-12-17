import { describe, it, expect } from "vitest";
import { classify, type Ticket } from "@/lib/automations/ticketTriage";
import { readCsvRows } from "@/lib/connectors/csv";

describe("ticket triage automation", () => {
  const tickets = readCsvRows("db/seed-data/tickets.csv");

  it("achieves 100% category+priority on tickets.csv", () => {
    for (const t of tickets) {
      const c = classify(t as Ticket);
      expect(c.category, `${t.ticket_id} category`).toBe(t.category);
      expect(c.priority, `${t.ticket_id} priority`).toBe(t.priority);
    }
  });
});
