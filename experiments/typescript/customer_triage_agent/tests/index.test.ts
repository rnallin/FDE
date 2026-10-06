import { describe, expect, it } from "vitest";
import { classify } from "../src/classifier";
import { ConsoleSlackClient } from "../src/slack";
import worker, { approvalStore } from "../src/index";

describe("classifier", () => {
  it("flags account access issues as high", () => {
    const result = classify({
      ticket_id: "T1",
      channel: "email",
      subject: "Cannot log in",
      body: "Invalid credentials on both web and mobile.",
    });
    expect(result.category).toBe("account_access");
    expect(result.priority).toBe("high");
    expect(result.requires_approval).toBe(false);
  });

  it("flags refund billing issues as high and requiring approval", () => {
    const result = classify({
      ticket_id: "T2",
      channel: "email",
      subject: "Refund for duplicate charge",
      body: "I was charged twice this month.",
    });
    expect(result.category).toBe("billing");
    expect(result.priority).toBe("high");
    expect(result.requires_approval).toBe(true);
    expect(result.route).toBe("senior_approval");
  });

  it("routes general inquiries as low", () => {
    const result = classify({
      ticket_id: "T3",
      channel: "web",
      subject: "Feedback on new design",
      body: "Nice work!",
    });
    expect(result.category).toBe("general_inquiry");
    expect(result.priority).toBe("low");
    expect(result.route).toBe("general_queue");
  });

  it("rolls back to manual review when nothing matches", () => {
    const result = classify({
      ticket_id: "T4",
      channel: "email",
      subject: "zebra xyzzy",
      body: "plugh quux",
    });
    expect(result.confidence).toBe(0);
    expect(result.rolled_back).toBe(true);
    expect(result.route).toBe("manual_review");
  });
});

describe("worker", () => {
  it("returns classification for a valid POST", async () => {
    const request = new Request("http://localhost/classify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ticket_id: "T4",
        channel: "chat",
        subject: "Service is down",
        body: "Dashboard is blank.",
      }),
    });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(200);
    const json = (await response.json()) as any;
    expect(json.ticket_id).toBe("T4");
    expect(json.category).toBe("technical_issue");
    expect(json.priority).toBe("high");
    expect(json.persisted).toBe(false);
  });

  it("rejects non-POST methods", async () => {
    const request = new Request("http://localhost/classify", { method: "GET" });
    const response = await worker.fetch(request, {} as any, {} as any);
    expect(response.status).toBe(405);
  });
});

describe("approval flow", () => {
  it("posts a Slack request and accepts a human decision", async () => {
    const slack = new ConsoleSlackClient();
    approvalStore.clear();

    const classifyResponse = await worker.fetch(
      new Request("http://localhost/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: "T9",
          channel: "email",
          subject: "Refund for duplicate charge",
          body: "I was charged twice this month.",
        }),
      }),
      { SLACK: slack } as any,
      {} as any
    );
    expect(classifyResponse.status).toBe(200);
    const classified = (await classifyResponse.json()) as any;
    expect(classified.approval_status).toBe("pending");
    expect(slack.sent).toHaveLength(1);
    expect(slack.sent[0]).toContain("T9");

    const approveResponse = await worker.fetch(
      new Request("http://localhost/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket_id: "T9", decision: "approve" }),
      }),
      {} as any,
      {} as any
    );
    expect(approveResponse.status).toBe(200);
    const approved = (await approveResponse.json()) as any;
    expect(approved.status).toBe("approved");
  });

  it("rejects approval for tickets that are not pending", async () => {
    approvalStore.clear();
    const response = await worker.fetch(
      new Request("http://localhost/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticket_id: "T999", decision: "approve" }),
      }),
      {} as any,
      {} as any
    );
    expect(response.status).toBe(404);
  });
});
