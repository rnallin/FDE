export type Ticket = {
  ticket_id: string;
  channel: string;
  subject: string;
  body: string;
};

export type Classification = {
  ticket_id: string;
  category: string;
  priority: "low" | "medium" | "high";
  route: string;
  requires_approval: boolean;
  confidence: number;
  rolled_back: boolean;
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  account_access: ["log in", "login", "password", "credentials", "locked out"],
  billing: ["invoice", "refund", "charge", "duplicate", "billing address", "subscription"],
  technical_issue: ["down", "500", "error", "not loading", "blank", "broken", "cannot access"],
  feature_request: ["feature", "export", "would be great", "wish", "it would be"],
  general_inquiry: ["how do", "difference between", "guide", "feedback", "nice work"],
};

export const CONFIDENCE_ROLLBACK_THRESHOLD = 0.4;

function detectCategory(text: string): { category: string; confidence: number } {
  const lower = text.toLowerCase();
  let best: { category: string; matched: number } = { category: "general_inquiry", matched: 0 };
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    const matched = keywords.filter((keyword) => lower.includes(keyword)).length;
    if (matched > best.matched) {
      best = { category, matched };
    }
  }
  const confidence = best.matched === 0 ? 0 : Math.min(1, 0.4 + 0.3 * best.matched);
  return { category: best.category, confidence };
}

const ROUTINE_CHANGE_SIGNALS = ["update", "change address", "billing address", "change my", "change our"];
const BILLING_URGENT_SIGNALS = ["refund", "charge", "duplicate", "wrong", "did not purchase", "overcharged"];

function isRoutineChange(lower: string): boolean {
  return (
    ROUTINE_CHANGE_SIGNALS.some((s) => lower.includes(s)) &&
    !BILLING_URGENT_SIGNALS.some((s) => lower.includes(s))
  );
}

function priorityFor(category: string, text: string): "low" | "medium" | "high" {
  const lower = text.toLowerCase();
  if (category === "account_access" || category === "technical_issue") {
    if (lower.includes("cannot") || lower.includes("completely") || lower.includes("down") || lower.includes("500")) {
      return "high";
    }
    return "medium";
  }
  if (category === "billing") {
    if (isRoutineChange(lower)) {
      return "low";
    }
    if (lower.includes("refund") || lower.includes("duplicate") || lower.includes("wrong")) {
      return "high";
    }
    return "medium";
  }
  return "low";
}

export function classify(ticket: Ticket): Classification {
  const text = `${ticket.subject} ${ticket.body}`;
  const { category, confidence } = detectCategory(text);
  const rolled_back = confidence < CONFIDENCE_ROLLBACK_THRESHOLD;
  const priority = priorityFor(category, text);

  const requires_approval =
    priority === "high" && (category === "billing" || category === "technical_issue");
  let route = "general_queue";
  if (rolled_back) {
    route = "manual_review";
  } else if (requires_approval) {
    route = "senior_approval";
  } else if (priority === "high") {
    route = "urgent_queue";
  } else if (category === "billing" || category === "account_access") {
    route = "standard_queue";
  }

  return {
    ticket_id: ticket.ticket_id,
    category,
    priority,
    route,
    requires_approval,
    confidence,
    rolled_back,
  };
}
