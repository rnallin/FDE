process.env.DATABASE_URL = "pglite:memory";

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { API_SCOPES } from "@/lib/governance/rbac";
import { MCP_TOOLS, REST_ENDPOINTS, SCOPES } from "@/lib/content/api-reference";
import { AP_STEPS, CYCLE } from "@/lib/content/product";
import { LESSONS, getLesson } from "@/lib/content/academy";
import { getReport, listReports, peersSentence, reportSlug, toPublicReport } from "@/lib/content/research";
import { DEFAULT_HOURLY_BRL } from "@/lib/roi/hourly";
import { demoSnapshot } from "@/lib/connectors/demo";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";

const root = process.cwd();
const read = (file: string) => readFileSync(path.join(root, file), "utf8");

/** What the site promises has to be what the code does. */
describe("API reference on /docs", () => {
  it("lists exactly the MCP tools the server registers, with their scopes", () => {
    const source = read("lib/mcp.ts");
    const registered = source
      .split("server.registerTool(")
      .slice(1)
      .map((block) => [
        block.match(/"([a-z_]+)"/)![1],
        block.match(/need\("([a-z:]+)"\)/)?.[1],
      ]);
    expect(MCP_TOOLS.map((t) => [t.name, t.scope]).sort()).toEqual(registered.sort());
  });

  it("lists only REST routes that exist, and never the approval decision", () => {
    for (const e of REST_ENDPOINTS) {
      const file = `app${e.path.replace(/\{(\w+)\}/g, "[$1]")}/route.ts`;
      expect(existsSync(path.join(root, file)), file).toBe(true);
      expect(read(file)).toContain(`function ${e.method}(`);
    }
    expect(REST_ENDPOINTS.some((e) => e.path.includes("decide"))).toBe(false);
  });

  it("lists every scope", () => {
    expect(SCOPES.map(([s]) => s)).toEqual([...API_SCOPES]);
  });
});

describe("product facts", () => {
  it("shows the same accounts-payable process the demo connector serves", () => {
    const snapshot = demoSnapshot();
    const ap = snapshot.processes.find((p) => p.key === "ap_invoice_triage")!;
    expect(AP_STEPS.map((s) => [s.name, s.minutes, s.bucket])).toEqual(
      ap.steps.map((s) => [s.name, s.minutes, s.bucket]),
    );
  });

  it("the default hourly cost is the one published in the report", () => {
    const published = listReports().flatMap((r) =>
      r.problems.flatMap((p) => p.assumptions.map((a) => a.value)),
    );
    expect(published).toContain(DEFAULT_HOURLY_BRL);
    expect(DEFAULT_HOURLY_BRL).toBeCloseTo((4120 * 1.8) / 160, 2);
  });

  it("describes the 8 steps of the cycle", () => {
    expect(CYCLE).toHaveLength(8);
  });

  it("publishes an example audit with range, assumptions and hourly-cost source", () => {
    const demo = JSON.parse(read("public/demo-audit.json")) as { stateOfWork: StateOfWorkContent };
    const { totalBottleneckCostBrl: t, assumptions, hourlyCost } = demo.stateOfWork;
    expect(t.conservative).toBeLessThan(t.base);
    expect(t.base).toBeLessThan(t.optimistic);
    expect(assumptions.length).toBeGreaterThan(0);
    expect(hourlyCost.source).toBeTruthy();
  });
});

describe("Academy", () => {
  it("has one Markdown file per lesson, and no orphans", () => {
    const files = readdirSync(path.join(root, "content/academy")).map((f) => f.replace(/\.md$/, ""));
    expect(files.sort()).toEqual(LESSONS.map((l) => l.slug).sort());
  });

  it("leaves the gamification out", () => {
    for (const { slug } of LESSONS) {
      expect(getLesson(slug)!.body, slug).not.toMatch(/\bXP\b|badge|quest\b|insígnia/i);
    }
  });
});

describe("Research", () => {
  it.each(listReports().map((r) => [r.id, r] as const))("%s: every R$ has range, assumptions and sources", (_, r) => {
    const sources = new Set(r.sources.map((s) => s.id));
    expect(getReport(reportSlug(r.id))?.id).toBe(r.id);
    expect(r.sources.every((s) => s.license)).toBe(true);
    expect(r.problems).toHaveLength(3);
    for (const p of r.problems) {
      expect(p.costBrl.conservative).toBeLessThanOrEqual(p.costBrl.base);
      expect(p.costBrl.base).toBeLessThanOrEqual(p.costBrl.optimistic);
      expect(p.costMethod).toBeTruthy();
      expect(p.assumptions.length).toBeGreaterThan(0);
      // The average alone misleads: a few companies pull it up.
      expect(p.typicalCompany).toBeDefined();
      for (const a of p.assumptions) expect(sources.has(a.source) || a.source, a.id).toBeTruthy();
    }
    expect(r.limitations.length).toBeGreaterThan(0);
    // the page shows the first four: the overlap warning has to be among them
    expect(r.limitations.slice(0, 4).join(" ")).toContain("Não some os benefícios");
  });

  it("says who each company was compared with, and marks a weak finding", () => {
    const [ga, , credits] = listReports()[0].problems;
    expect(peersSentence(ga)).toBe(
      "Comparamos 80 empresas: 30 com o próprio setor e porte; 50 com todas as de porte médio, de qualquer setor.",
    );
    expect(credits.concentration.multipleWithoutTop5.base).toBeLessThan(1);
    expect(credits.evidence).toBe("indication");
    expect(ga.evidence).toBe("supported");
  });

  // `research/` is not deployed with the service, so the committed copy can go stale.
  const raw = path.join(root, "../research/out/state_of_work_contabilidade_2026.json");
  it.runIf(existsSync(raw))("matches research/out (run `npm run research:sync`)", () => {
    const fresh = JSON.parse(JSON.stringify(toPublicReport(JSON.parse(readFileSync(raw, "utf8")))));
    const copy = JSON.parse(read("content/research/state_of_work_contabilidade_2026.json"));
    expect(copy).toEqual(fresh);
  });
});
