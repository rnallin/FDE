import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { expect, it, vi } from "vitest";
import { createMcpConnector } from "@/lib/connectors/mcpClient";
import { createPostgresConnector } from "@/lib/connectors/postgres";

// No database here: only what the connector says about itself matters.
vi.mock("postgres", () => ({
  default: () => {
    const sql = Object.assign(() => Promise.resolve([]), {
      begin: (fn: (tx: unknown) => unknown) => fn(() => Promise.resolve()),
    });
    return sql;
  },
}));

// Regression: the snapshot used the whole URL as the system name, password
// included, and that name goes to the graph, the reports and the prompts.
it("the Postgres snapshot never carries the connection string", async () => {
  const c = createPostgresConnector("pg", { url: "postgres://auditor:S3nh4@db.cliente.com.br:5432/erp" });
  const snap = await c.snapshot();
  expect(snap.systems).toEqual([{ key: "postgres", name: "db.cliente.com.br", kind: "database" }]);
  expect(JSON.stringify(snap)).not.toMatch(/S3nh4|auditor/);
});

it("the MCP snapshot never carries a token from the address", async () => {
  const http = createServer(async (req, res) => {
    const server = new McpServer({ name: "erp", version: "1.0.0" });
    server.registerTool("list_items", { description: "x" }, async () => ({ content: [] }));
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
    await server.connect(transport);
    await transport.handleRequest(req, res);
  });
  await new Promise<void>((ok) => http.listen(0, "localhost", ok));
  const { port } = http.address() as AddressInfo;
  const c = await createMcpConnector("mcp1", { url: `http://localhost:${port}/s/S3nh4/mcp?key=S3nh4` });
  const snap = await c.snapshot();
  expect(snap.systems).toEqual([{ key: "mcp1", name: "localhost", kind: "mcp" }]);
  expect(JSON.stringify(snap)).not.toContain("S3nh4");
  http.closeAllConnections();
  http.close();
});
