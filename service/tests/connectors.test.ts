import { describe, it, expect } from "vitest";
import { demoSnapshot, createDemoConnector } from "@/lib/connectors/demo";
import { isReadOnlyQuery } from "@/lib/connectors/postgres";
import { toolKind } from "@/lib/connectors/mcpClient";
import { createOpenApiConnector } from "@/lib/connectors/openapi";
import { createCsvConnector } from "@/lib/connectors/csv";

describe("demo connector", () => {
  it("snapshot has expected shapes", async () => {
    const snap = demoSnapshot();
    const q2c = snap.processes.find((p) => p.key === "quote_to_cash");
    expect(q2c).toBeDefined();
    expect(q2c!.steps.length).toBe(20);
    const loops = q2c!.steps.filter((s) => s.loopsBackTo);
    expect(loops.length).toBe(7); // loops_back_to count in quote_process.csv
    expect(snap.processes.map((p) => p.key).sort()).toEqual([
      "ap_invoice_triage",
      "order_expedite",
      "quote_to_cash",
      "support_triage",
    ]);
    expect(snap.datasets.map((d) => d.key)).toContain("tickets");
    expect(snap.datasets.map((d) => d.key)).toContain("ap_invoices");
    expect(snap.systems.length).toBeGreaterThan(5);
  });

  it("write tools record to outbox only", async () => {
    const c = createDemoConnector("demo");
    const res = (await c.callTool("route_ticket", {
      ticket_id: "TIC-101",
      queue: "urgent",
    })) as { ok: boolean };
    expect(res.ok).toBe(true);
  });
});

describe("postgres connector sql guard", () => {
  it("rejects non-readonly statements", () => {
    expect(isReadOnlyQuery("SELECT 1")).toBe(true);
    expect(isReadOnlyQuery("WITH x AS (SELECT 1) SELECT * FROM x")).toBe(true);
    expect(isReadOnlyQuery("INSERT INTO t VALUES (1)")).toBe(false);
    expect(isReadOnlyQuery("UPDATE t SET a=1")).toBe(false);
    expect(isReadOnlyQuery("DROP TABLE t")).toBe(false);
    expect(isReadOnlyQuery("SELECT 1; DELETE FROM t")).toBe(false);
    expect(isReadOnlyQuery("  select * from t where x = 'drop'")).toBe(true);
  });
});

describe("openapi connector", () => {
  it("maps GET to read, others to write", async () => {
    const spec = {
      info: { title: "T" },
      paths: {
        "/items": {
          get: { operationId: "listItems" },
          post: { operationId: "createItem" },
        },
      },
    };
    const c = await createOpenApiConnector("oa", { spec });
    const tools = await c.listTools();
    expect(tools.find((t) => t.name === "listItems")!.kind).toBe("read");
    expect(tools.find((t) => t.name === "createItem")!.kind).toBe("write");
  });
});

describe("mcp tool kind heuristic", () => {
  it("respects annotations then name heuristic", () => {
    expect(toolKind("delete_user", { destructiveHint: true })).toBe("write");
    expect(toolKind("anything", { readOnlyHint: true })).toBe("read");
    expect(toolKind("create_ticket")).toBe("write");
    expect(toolKind("update_order")).toBe("write");
    expect(toolKind("send_email")).toBe("write");
    expect(toolKind("list_items")).toBe("read");
    expect(toolKind("get_ticket")).toBe("read");
  });
});

describe("csv connector", () => {
  it("detects process-shaped files", async () => {
    const c = createCsvConnector("csv1", {
      name: "up",
      files: [
        {
          name: "proc.csv",
          content:
            "step_id,step_name,system,owner,typical_time_minutes,bucket\n1,A,Sys,X,5,agent\n",
        },
        { name: "data.csv", content: "a,b\n1,2\n" },
      ],
    });
    const snap = await c.snapshot();
    expect(snap.processes.length).toBe(1);
    expect(snap.datasets.length).toBe(2);
  });
});
