process.env.DATABASE_URL = "pglite:memory";
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;

import { describe, it, expect, beforeAll } from "vitest";
import { getDb } from "@/lib/db/client";
import { organization, apiKeys, approvals } from "@/lib/db/schema";
import { generateApiKey } from "@/lib/services/team";
import { GET as overviewGET } from "@/app/api/v1/overview/route";
import { POST as decidePOST } from "@/app/api/v1/approvals/[id]/decide/route";
import { POST as mcpPOST } from "@/app/api/mcp/route";

const ORG = "org-api";
let ownerToken = "";
let viewerToken = "";

beforeAll(async () => {
  const { db } = await getDb();
  await db.insert(organization).values({ id: ORG, name: "API", slug: "api" });
  for (const [name, role] of [
    ["owner-key", "owner"],
    ["viewer-key", "viewer"],
  ] as const) {
    const { token, hash, prefix } = generateApiKey();
    await db.insert(apiKeys).values({
      orgId: ORG,
      name,
      keyHash: hash,
      prefix,
      role,
      createdBy: "u",
    });
    if (role === "owner") ownerToken = token;
    else viewerToken = token;
  }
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

  it("decide 403 for viewer key", async () => {
    const { db } = await getDb();
    const [a] = await db
      .insert(approvals)
      .values({
        orgId: ORG,
        subjectType: "plan",
        subjectId: "x",
        summary: "s",
        status: "pending",
        expiresAt: new Date(Date.now() + 86400_000),
      })
      .returning();
    const req = new Request(`http://x/api/v1/approvals/${a.id}/decide`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${viewerToken}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ decision: "approve" }),
    });
    const res = await decidePOST(req, {
      params: Promise.resolve({ id: a.id }),
    });
    expect(res.status).toBe(403);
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

  async function rpc(body: Record<string, unknown>) {
    const res = await mcpPOST(mcpReq(body));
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
});
