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
};

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  account_access: ["log in", "login", "password", "credentials", "locked out"],
  billing: ["invoice", "refund", "charge", "duplicate", "billing address", "subscription"],
  technical_issue: ["down", "500", "error", "not loading", "blank", "broken", "cannot access"],
  feature_request: ["feature", "export", "would be great", "wish", "it would be"],
  general_inquiry: ["how do", "difference between", "guide", "feedback", "nice work"],
};

function detectCategory(text: string): string {
  const lower = text.toLowerCase();
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (keywords.some((keyword) => lower.includes(keyword))) {
      return category;
    }
  }
  return "general_inquiry";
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
    if (lower.includes("refund") || lower.includes("duplicate") || lower.includes("wrong")) {
      return "high";
    }
    return "medium";
  }
  return "low";
}

export function classify(ticket: Ticket): Classification {
  const text = `${ticket.subject} ${ticket.body}`;
  const category = detectCategory(text);
  const priority = priorityFor(category, text);

  const requires_approval = priority === "high" && (category === "billing" || category === "technical_issue");
  let route = "general_queue";
  if (requires_approval) {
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
  };
}
