import type { Classification } from "./classifier";

export interface SlackClient {
  postApprovalRequest(classification: Classification): Promise<string>;
}

// Default: "send" to Slack by logging. Use in tests and local dev.
export class ConsoleSlackClient implements SlackClient {
  sent: string[] = [];

  async postApprovalRequest(c: Classification): Promise<string> {
    const message = JSON.stringify({
      channel: "#support-approvals",
      text: `Approval needed: ${c.ticket_id} → ${c.route} (${c.category}/${c.priority})`,
      actions: ["approve", "reject"],
    });
    this.sent.push(message);
    return message;
  }
}

// Production path: post to a real Slack incoming webhook.
export class WebhookSlackClient implements SlackClient {
  constructor(private webhookUrl: string) {}

  async postApprovalRequest(c: Classification): Promise<string> {
    const text = `Approval needed: ${c.ticket_id} → ${c.route} (${c.category}/${c.priority})`;
    const response = await fetch(this.webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    if (!response.ok) {
      throw new Error(`Slack webhook failed: ${response.status}`);
    }
    return text;
  }
}

export type SlackEnv = {
  SLACK_WEBHOOK_URL?: string;
  SLACK?: SlackClient;
};

export function slackClientFor(env: SlackEnv): SlackClient {
  if (env.SLACK) {
    return env.SLACK;
  }
  if (env.SLACK_WEBHOOK_URL) {
    return new WebhookSlackClient(env.SLACK_WEBHOOK_URL);
  }
  return new ConsoleSlackClient();
}
