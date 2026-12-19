import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { testDb, type Db } from "./helpers";
import type { DbHandle } from "@/lib/db/client";
import {
  benchmarkPosition,
  findBenchmark,
  importStateOfWork,
  normalizeBucket,
} from "@/lib/services/benchmarks";

// Minimal document following the research JSON contract.
const DOC = {
  id: "state_of_work_contabilidade_2026",
  title: "State of Work — Contabilidade & BPO",
  vertical: "contabilidade-bpo",
  generatedAt: "2026-12-17",
  sources: [{ id: "cvm_dfp", url: "https://dados.cvm.gov.br/", license: "ODbL" }],
  problems: [{ rank: 1, id: "ap", agentSolution: { bucket: "code" } }],
  benchmarks: [
    { indicatorId: "ap_touchless_rate", year: 2024, p25: 0.3, p50: 0.45, p75: 0.6, n: 120 },
    { indicatorId: "ap_touchless_rate", year: 2025, p25: 0.35, p50: 0.5, p75: 0.7, n: 140 },
  ],
};

let handle: DbHandle;
let db: Db;
beforeAll(async () => {
  handle = await testDb();
  db = handle.db;
});
afterAll(async () => {
  await handle.close();
});

describe("benchmarks", () => {
  it("imports idempotently and returns the latest year", async () => {
    expect(await importStateOfWork(db, DOC)).toBe(2);
    expect(await importStateOfWork(db, DOC)).toBe(2); // upsert, no duplicates
    const b = await findBenchmark(db, "contabilidade-bpo", "ap_touchless_rate");
    expect(b).toMatchObject({ year: 2025, p50: 0.5, n: 140, reportId: DOC.id });
    expect(await findBenchmark(db, "contabilidade-bpo", "missing")).toBeNull();
  });

  it("rejects documents without sources", async () => {
    await expect(importStateOfWork(db, { ...DOC, sources: [] })).rejects.toThrow();
  });

  it("places values against quartiles in the right direction", () => {
    const q = { p25: 0.35, p50: 0.5, p75: 0.7 };
    expect(benchmarkPosition(0.8, q, true)).toBe("quartil_superior");
    expect(benchmarkPosition(0.6, q, true)).toBe("acima_da_mediana");
    expect(benchmarkPosition(0.4, q, true)).toBe("abaixo_da_mediana");
    expect(benchmarkPosition(0.1, q, true)).toBe("quartil_inferior");
    // lower is better (e.g. no-PO rate)
    expect(benchmarkPosition(0.1, q, false)).toBe("quartil_superior");
    expect(benchmarkPosition(0.9, q, false)).toBe("quartil_inferior");
    expect(benchmarkPosition(0.5, { p25: null, p50: 0.5, p75: 0.7 }, true)).toBeNull();
  });

  it("normalizes report bucket names to the code values", () => {
    expect(normalizeBucket("eliminate")).toBe("delete");
    expect(normalizeBucket("code")).toBe("plain_code");
    expect(normalizeBucket("Agente")).toBe("agent");
    expect(() => normalizeBucket("robot")).toThrow();
  });
});
