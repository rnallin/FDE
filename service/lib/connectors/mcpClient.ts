import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { assertSecureUrl, endpointLabel } from "@/lib/governance/tls";
import type { Connector, ConnectorSnapshot, ToolDef } from "./types";

export interface McpConnectorConfig {
  url: string;
  headers?: Record<string, string>;
}

const WRITE_NAME_RE = /^(create|update|delete|send|post)/i;

interface McpAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
}

export function toolKind(
  name: string,
  annotations?: McpAnnotations,
): "read" | "write" {
  if (annotations?.destructiveHint) return "write";
  if (annotations?.readOnlyHint) return "read";
  if (!annotations) return WRITE_NAME_RE.test(name) ? "write" : "read";
  return WRITE_NAME_RE.test(name) ? "write" : "read";
}

export async function createMcpConnector(
  id: string,
  config: McpConnectorConfig,
): Promise<Connector> {
  const client = new Client({ name: "forward", version: "0.1.0" });
  const transport = new StreamableHTTPClientTransport(assertSecureUrl(config.url), {
    requestInit: { headers: config.headers, redirect: "error" },
  });
  await client.connect(transport);
  const listed = await client.listTools();
  const tools: ToolDef[] = listed.tools.map((t) => ({
    name: t.name,
    description: t.description ?? t.name,
    kind: toolKind(t.name, t.annotations as McpAnnotations | undefined),
    inputSchema: z.record(z.string(), z.unknown()),
  }));
  return {
    id,
    type: "mcp",
    mode: "read",
    async snapshot(): Promise<ConnectorSnapshot> {
      return {
        systems: [{ key: id, name: endpointLabel(config.url, "mcp"), kind: "mcp" }],
        processes: [],
        datasets: [],
        roles: [],
      };
    },
    listTools: () => Promise.resolve(tools),
    callTool: async (name, args) => {
      const tool = tools.find((t) => t.name === name);
      if (!tool) throw new Error(`unknown tool ${name}`);
      return client.callTool({
        name,
        arguments: (args ?? {}) as Record<string, unknown>,
      });
    },
  };
}
