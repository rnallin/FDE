import { z } from "zod";
import { endpointLabel, secureFetch } from "@/lib/governance/tls";
import type { Connector, ConnectorSnapshot, ToolDef } from "./types";

export interface OpenApiConnectorConfig {
  specUrl?: string;
  spec?: Record<string, unknown>;
  baseUrl?: string;
  headers?: Record<string, string>;
}

interface Operation {
  opId: string;
  method: string;
  path: string;
  description: string;
}

function opsFromSpec(spec: Record<string, unknown>): Operation[] {
  const paths = (spec.paths ?? {}) as Record<
    string,
    Record<string, { operationId?: string; summary?: string; description?: string }>
  >;
  const ops: Operation[] = [];
  for (const [p, methods] of Object.entries(paths)) {
    for (const [method, op] of Object.entries(methods)) {
      if (!["get", "post", "put", "patch", "delete", "head"].includes(method)) {
        continue;
      }
      const opId =
        op.operationId ??
        `${method}_${p.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "")}`;
      ops.push({
        opId,
        method: method.toUpperCase(),
        path: p,
        description: op.summary ?? op.description ?? `${method.toUpperCase()} ${p}`,
      });
    }
  }
  return ops;
}

function toJsonSchema(op: Operation, spec: Record<string, unknown>): z.ZodTypeAny {
  void op;
  void spec;
  return z.record(z.string(), z.unknown());
}

export async function createOpenApiConnector(
  id: string,
  config: OpenApiConnectorConfig,
): Promise<Connector> {
  const spec =
    config.spec ??
    (config.specUrl
      ? ((await (await secureFetch(config.specUrl)).json()) as Record<string, unknown>)
      : {});
  const baseUrl =
    config.baseUrl ??
    ((spec.servers as Array<{ url: string }> | undefined)?.[0]?.url ?? "");
  const ops = opsFromSpec(spec);
  const tools: ToolDef[] = ops.map((op) => ({
    name: op.opId,
    description: `${op.method} ${op.path} — ${op.description}`,
    kind: op.method === "GET" ? "read" : "write",
    inputSchema: toJsonSchema(op, spec),
  }));

  return {
    id,
    type: "openapi",
    mode: "read",
    async snapshot(): Promise<ConnectorSnapshot> {
      const info = spec.info as { title?: string } | undefined;
      return {
        systems: [
          {
            key: id,
            name: info?.title ?? endpointLabel(baseUrl, "openapi"),
            kind: "api",
          },
        ],
        processes: [],
        datasets: [],
        roles: [],
      };
    },
    listTools: () => Promise.resolve(tools),
    callTool: async (name, args) => {
      const op = ops.find((o) => o.opId === name);
      if (!op) throw new Error(`unknown tool ${name}`);
      let path = op.path;
      const params = (args ?? {}) as Record<string, unknown>;
      const query = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (path.includes(`{${k}}`)) {
          path = path.replace(`{${k}}`, encodeURIComponent(String(v)));
        } else if (op.method === "GET") {
          query.set(k, String(v));
        }
      }
      const url = `${baseUrl}${path}${query.size ? `?${query}` : ""}`;
      const res = await secureFetch(url, {
        method: op.method,
        headers: { "content-type": "application/json", ...config.headers },
        body: op.method === "GET" ? undefined : JSON.stringify(params),
      });
      if (!res.ok) throw new Error(`${op.method} ${path} -> ${res.status}`);
      return res.json();
    },
  };
}
