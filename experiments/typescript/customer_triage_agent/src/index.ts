import { classify, Ticket } from "./classifier";

export interface Env {
  DB?: D1Database;
}

async function handleRequest(request: Request, env: Env): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST required" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = (await request.json()) as Ticket;
    if (!body.ticket_id || !body.subject || !body.body) {
      return new Response(JSON.stringify({ error: "missing ticket_id, subject, or body" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const result = classify(body);
    let persisted = false;

    if (env.DB) {
      await env.DB.prepare(
        `INSERT INTO tickets (ticket_id, channel, subject, body, category, priority, requires_approval)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          result.ticket_id,
          body.channel,
          body.subject,
          body.body,
          result.category,
          result.priority,
          result.requires_approval ? 1 : 0
        )
        .run();
      persisted = true;
    }

    return new Response(JSON.stringify({ ...result, persisted }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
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
