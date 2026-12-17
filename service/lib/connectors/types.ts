import type { z } from "zod";

export interface ToolDef {
  name: string;
  description: string;
  kind: "read" | "write";
  inputSchema: z.ZodTypeAny;
}

export interface ProcessSnapshot {
  key: string;
  name: string;
  volumePerMonth: number;
  steps: Array<{
    id: string;
    name: string;
    system: string;
    owner: string;
    minutes: number;
    loopsBackTo?: string;
    bucket?: "delete" | "plain_code" | "agent" | "human";
  }>;
}

export interface ConnectorSnapshot {
  systems: Array<{ key: string; name: string; kind: string }>;
  processes: ProcessSnapshot[];
  datasets: Array<{
    key: string;
    name: string;
    system: string;
    columns: string[];
    rowCount: number;
    sample: Record<string, unknown>[];
  }>;
  roles: Array<{ key: string; name: string; system?: string }>;
}

export interface Connector {
  id: string;
  type: string;
  mode: "read" | "write";
  snapshot(): Promise<ConnectorSnapshot>;
  listTools(): Promise<ToolDef[]>;
  callTool(name: string, args: unknown): Promise<unknown>;
}

export const emptySnapshot = (): ConnectorSnapshot => ({
  systems: [],
  processes: [],
  datasets: [],
  roles: [],
});
