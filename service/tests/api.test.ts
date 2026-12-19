process.env.DATABASE_URL = "pglite:memory";
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;
delete process.env.AI_GATEWAY_API_KEY;

import { describe, it, expect, beforeAll, vi } from "vitest";
import { getDb } from "@/lib/db/client";
import { organization, apiKeys, approvals } from "@/lib/db/schema";
import { generateApiKey } from "@/lib/services/team";
import { GET as overviewGET } from "@/app/api/v1/overview/route";
import { POST as askPOST } from "@/app/api/v1/ask/route";
import { publicError } from "@/lib/errors";
import { decide } from "@/lib/governance/approvals";
import { POST as mcpPOST } from "@/app/api/mcp/route";
import { POST as runsPOST } from "@/app/api/v1/runs/route";

const ORG = "org-api";
let ownerToken = "";
let readOnlyToken = "";
let expiredToken = "";

beforeAll(async () => {
  const { db } = await getDb();
  await db.insert(organization).values({ id: ORG, name: "API", slug: "api" });
  {
    const { token, hash, prefix } = generateApiKey();
    await db.insert(apiKeys).values({
      orgId: ORG,
      name: "owner-key",
      keyHash: hash,
      prefix,
      role: "owner",
      createdBy: "u",
    });
    ownerToken = token;
  }
  for (const [name, expiresAt] of [
    ["read-only-key", null],
    ["expired-key", new Date(Date.now() - 1000)],
  ] as const) {
    const { token, hash, prefix } = generateApiKey();
    await db.insert(apiKeys).values({
      orgId: ORG,
      name,
      keyHash: hash,
      prefix,
      role: "owner",
      scopes: ["read"],
      expiresAt,
      createdBy: "u",
    });
    if (expiresAt) expiredToken = token;
    else readOnlyToken = token;
  }
});

describe("API key scopes and expiry", () => {
  const get = (token: string) =>
    overviewGET(
      new Request("http://x/api/v1/overview", {
        headers: { authorization: `Bearer ${token}` },
      }),
    );

  it("expired keys are rejected", async () => {
    expect((await get(expiredToken)).status).toBe(401);
    expect((await get(readOnlyToken)).status).toBe(200);
  });

  it("a read-only key cannot start an audit", async () => {
    const res = await runsPOST(
      new Request("http://x/api/v1/runs", {
        method: "POST",
        headers: { authorization: `Bearer ${readOnlyToken}`, "content-type": "application/json" },
        body: "{}",
      }),
    );
    expect(res.status).toBe(403);
  });
});

describe("REST v1", () => {
  it("401 without key, 200 overview with key", async () => {
    const unauth = await overviewGET(new Request("http://x/api/v1/overview"));
    expect(unauth.status).toBe(401);
    const res = await overviewGET(
      new Request("http://x/api/v1/overview", {
        headers: { authorization: `Bearer ${ownerToken}` },
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("pendingApprovals");
  });

  it("approval decisions are human-only, and an API key does not even learn if one exists", async () => {
    const { db } = await getDb();
    const [a] = await db
      .insert(approvals)
      .values({
        orgId: ORG,
        subjectType: "plan",
        subjectId: "y",
        summary: "s",
        status: "pending",
        expiresAt: new Date(Date.now() + 86400_000),
      })
      .returning();
    for (const type of ["api_key", "agent", "system"] as const) {
      for (const id of [a.id, "missing"]) {
        await expect(
          decide(db, { id: "k", type, orgId: ORG, role: "owner" }, id, "approve"),
        ).rejects.toThrow(/human user/);
      }
    }
  });

  it("checks the key before the body, and a bad body is a 400", async () => {
    const ask = (body: string, token?: string) =>
      askPOST(
        new Request("http://x/api/v1/ask", {
          method: "POST",
          headers: token ? { authorization: `Bearer ${token}` } : {},
          body,
        }),
      );
    expect((await ask("{not json")).status).toBe(401);
    expect((await ask("{not json", ownerToken)).status).toBe(400);
    expect((await ask(JSON.stringify({ question: "x".repeat(2001) }), ownerToken)).status).toBe(400);
    expect((await ask(JSON.stringify({ question: "Qual o gargalo?" }), ownerToken)).status).toBe(200);
  });

  it("unexpected errors leave the server without their message", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const leak = new Error("Failed query: select * from runs params: org-1,S3nh4");
    leak.name = "DrizzleQueryError";
    expect(publicError(leak)).toEqual({ status: 500, message: "internal error" });
    expect(publicError(new Error("getaddrinfo ENOTFOUND db.cliente.com.br"))).toMatchObject({ status: 500 });
    expect(JSON.stringify(log.mock.calls)).not.toContain("S3nh4");
    expect(publicError(new Error("nenhum briefing encontrado"))).toEqual({ status: 404, message: "nenhum briefing encontrado" });
    expect(publicError(new Error("conector não encontrado"))).toMatchObject({ status: 404 });
    log.mockRestore();
  });
});

describe("MCP server", () => {
  const mcpReq = (body: unknown, token = ownerToken) =>
    new Request("http://x/api/mcp", {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(body),
    });

  async function rpc(body: Record<string, unknown>, token = ownerToken) {
    const res = await mcpPOST(mcpReq(body, token));
    const text = await res.text();
    // response may be SSE-framed
    const dataLine = text
      .split("\n")
      .find((l) => l.startsWith("data:"));
    return JSON.parse(dataLine ? dataLine.slice(5) : text);
  }

  it("initialize + tools/list exposes tools without approval decisions", async () => {
    const init = await rpc({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      },
    });
    expect(init.result?.serverInfo?.name).toBe("forward");
    const list = await rpc({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    const names = (list.result?.tools ?? []).map((t: { name: string }) => t.name);
    expect(names).toContain("get_operation_overview");
    expect(names).toContain("ask_fde");
    expect(names).toEqual(
      expect.arrayContaining(["get_state_of_work", "get_benchmarks", "score_sales_call"]),
    );
    expect(names.some((n: string) => n.includes("decide") || n.includes("approve"))).toBe(false);
  });

  it("tools/call get_operation_overview works", async () => {
    const res = await rpc({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "get_operation_overview", arguments: {} },
    });
    expect(res.result).toBeDefined();
    const payload = JSON.parse(res.result.content[0].text);
    expect(payload).toHaveProperty("pendingApprovals");
  });

  const call = (name: string, args: Record<string, unknown>, token = ownerToken) =>
    rpc({ jsonrpc: "2.0", id: 9, method: "tools/call", params: { name, arguments: args } }, token);

  it("get_state_of_work is null before the first diagnose", async () => {
    const res = await call("get_state_of_work", {});
    expect(JSON.parse(res.result.content[0].text)).toBeNull();
  });

  it("score_sales_call scores with the right scope and is refused without it", async () => {
    const args = {
      rep: "AE-1",
      format: "txt",
      content: "AE-1: Onde o fechamento atrasa?\nCliente: Na conciliação.",
    };
    const ok = await call("score_sales_call", args);
    const body = JSON.parse(ok.result.content[0].text);
    expect(body.metrics.rep.questions).toBe(1);
    expect(body).not.toHaveProperty("content");

    const denied = await call("score_sales_call", args, readOnlyToken);
    expect(denied.result.isError).toBe(true);
    expect(denied.result.content[0].text).toMatch(/score:calls/);
    const audit = await call("start_audit", {}, readOnlyToken);
    expect(audit.result.isError).toBe(true);
  });
});
