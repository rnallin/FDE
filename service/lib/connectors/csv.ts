import fs from "node:fs";
import path from "node:path";
import Papa from "papaparse";
import { z } from "zod";
import type { Connector, ConnectorSnapshot, ToolDef } from "./types";

export function parseCsvText(text: string): Record<string, string>[] {
  const res = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
  });
  return res.data;
}

export function readCsvRows(file: string): Record<string, string>[] {
  const abs = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  return parseCsvText(fs.readFileSync(abs, "utf8"));
}

export interface CsvConnectorConfig {
  name: string;
  files: Array<{ name: string; content: string }>;
}

const PROCESS_COLUMNS = [
  "step_name",
  "system",
  "owner",
  "typical_time_minutes",
];

function keyOf(name: string): string {
  return name
    .replace(/\.csv$/i, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

export function csvSnapshot(config: CsvConnectorConfig): ConnectorSnapshot {
  const snap: ConnectorSnapshot = {
    systems: [],
    processes: [],
    datasets: [],
    roles: [],
  };
  for (const file of config.files) {
    const rows = parseCsvText(file.content);
    const columns = rows.length ? Object.keys(rows[0]) : [];
    const key = keyOf(file.name);
    snap.datasets.push({
      key,
      name: file.name,
      system: "csv_upload",
      columns,
      rowCount: rows.length,
      sample: rows.slice(0, 5),
    });
    if (PROCESS_COLUMNS.every((c) => columns.includes(c))) {
      const steps = rows.map((r, i) => ({
        id: r.step_id ?? String(i + 1),
        name: r.step_name,
        system: r.system,
        owner: r.owner,
        minutes: Number(r.typical_time_minutes) || 0,
        loopsBackTo: r.loops_back_to || undefined,
        bucket: (r.bucket || undefined) as
          | "delete"
          | "plain_code"
          | "agent"
          | "human"
          | undefined,
      }));
      snap.processes.push({
        key,
        name: file.name,
        volumePerMonth: rows.length,
        steps,
      });
      for (const s of steps) {
        if (!snap.systems.some((sys) => sys.name === s.system)) {
          snap.systems.push({
            key: keyOf(s.system),
            name: s.system,
            kind: "csv_detected",
          });
        }
      }
    }
  }
  return snap;
}

export function createCsvConnector(
  id: string,
  config: CsvConnectorConfig,
  mode: "read" | "write" = "read",
): Connector {
  const files = new Map(config.files.map((f) => [keyOf(f.name), f]));
  const tools: ToolDef[] = [
    {
      name: "list_files",
      description: "List uploaded CSV datasets",
      kind: "read",
      inputSchema: z.object({}),
    },
    {
      name: "get_rows",
      description: "Get rows of a dataset by key",
      kind: "read",
      inputSchema: z.object({ key: z.string() }),
    },
  ];
  return {
    id,
    type: "csv",
    mode,
    snapshot: () => Promise.resolve(csvSnapshot(config)),
    listTools: () => Promise.resolve(tools),
    callTool: (name, args) => {
      if (name === "list_files") {
        return Promise.resolve([...files.keys()]);
      }
      if (name === "get_rows") {
        const { key } = args as { key: string };
        const file = files.get(key);
        if (!file) throw new Error(`unknown dataset ${key}`);
        return Promise.resolve(parseCsvText(file.content));
      }
      throw new Error(`unknown tool ${name}`);
    },
  };
}
