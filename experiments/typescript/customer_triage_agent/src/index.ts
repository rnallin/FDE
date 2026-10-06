import { classify, Ticket } from "./classifier";
import { slackClientFor, type SlackEnv } from "./slack";

export interface Env extends SlackEnv {
  DB?: D1Database;
}

// Simulated approval store — survives within a Worker isolate, good enough
// for dev and tests. In production this lives in D1 (see schema.sql).
export const approvalStore = new Map<string, "pending" | "approved" | "rejected">();

async function handleApprove(request: Request): Promise<Response> {
  const body = (await request.json()) as { ticket_id?: string; decision?: string };
  if (!body.ticket_id || (body.decision !== "approve" && body.decision !== "reject")) {
    return new Response(
      JSON.stringify({ error: "missing ticket_id or decision (approve|reject)" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }
  if (approvalStore.get(body.ticket_id) !== "pending") {
    return new Response(
      JSON.stringify({ error: `no pending approval for ${body.ticket_id}` }),
      { status: 404, headers: { "Content-Type": "application/json" } }
    );
  }
  const status = body.decision === "approve" ? "approved" : "rejected";
  approvalStore.set(body.ticket_id, status);
  return new Response(JSON.stringify({ ticket_id: body.ticket_id, status }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function handleClassify(request: Request, env: Env): Promise<Response> {
  const body = (await request.json()) as Ticket;
  if (!body.ticket_id || !body.subject || !body.body) {
    return new Response(JSON.stringify({ error: "missing ticket_id, subject, or body" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = classify(body);
  let persisted = false;
  let approval_status: string | null = null;

  if (env.DB) {
    await env.DB.prepare(
      `INSERT INTO tickets (ticket_id, channel, subject, body, category, priority, requires_approval, confidence, approval_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        result.ticket_id,
        body.channel,
        body.subject,
        body.body,
        result.category,
        result.priority,
        result.requires_approval ? 1 : 0,
        result.confidence,
        result.requires_approval || result.rolled_back ? "pending" : null
      )
      .run();
    persisted = true;
  }

  // Approval path: high-risk or rolled-back tickets ask a human via Slack
  // before they move — the agent never acts alone on those.
  if (result.requires_approval || result.rolled_back) {
    const slack = slackClientFor(env);
    await slack.postApprovalRequest(result);
    approvalStore.set(result.ticket_id, "pending");
    approval_status = "pending";
  }

  return new Response(JSON.stringify({ ...result, persisted, approval_status }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST required" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    if (url.pathname === "/approve") {
      return await handleApprove(request);
    }
    return await handleClassify(request, env);
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export default {
  async fetch(request: Request, env: Env, _ctx: ExecutionContext): Promise<Response> {
    return handleRequest(request, env);
  },
};
