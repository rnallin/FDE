import { classify, type Ticket } from "./classifier";

export type LabeledTicket = Ticket & { category: string; priority: string };

export type EvalResult = {
  total: number;
  category_correct: number;
  priority_correct: number;
  category_accuracy: number;
  priority_accuracy: number;
  rolled_back: number;
  failures: { ticket_id: string; field: string; expected: string; got: string }[];
};

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

export function parseTicketsCsv(text: string): LabeledTicket[] {
  const lines = text.trim().split("\n");
  const header = parseCsvLine(lines[0]);
  const col = (row: string[], name: string) => row[header.indexOf(name)] ?? "";
  return lines.slice(1).map((line) => {
    const row = parseCsvLine(line);
    return {
      ticket_id: col(row, "ticket_id"),
      channel: col(row, "channel"),
      subject: col(row, "subject"),
      body: col(row, "body"),
      category: col(row, "category"),
      priority: col(row, "priority"),
    };
  });
}

export function runEval(rows: LabeledTicket[]): EvalResult {
  const result: EvalResult = {
    total: rows.length,
    category_correct: 0,
    priority_correct: 0,
    category_accuracy: 0,
    priority_accuracy: 0,
    rolled_back: 0,
    failures: [],
  };

  for (const row of rows) {
    const predicted = classify(row);
    if (predicted.rolled_back) {
      result.rolled_back += 1;
    }
    if (predicted.category === row.category) {
      result.category_correct += 1;
    } else {
      result.failures.push({
        ticket_id: row.ticket_id,
        field: "category",
        expected: row.category,
        got: predicted.category,
      });
    }
    if (predicted.priority === row.priority) {
      result.priority_correct += 1;
    } else {
      result.failures.push({
        ticket_id: row.ticket_id,
        field: "priority",
        expected: row.priority,
        got: predicted.priority,
      });
    }
  }

  result.category_accuracy = result.total
    ? result.category_correct / result.total
    : 0;
  result.priority_accuracy = result.total
    ? result.priority_correct / result.total
    : 0;
  return result;
}
