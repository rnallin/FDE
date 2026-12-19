import { and, desc, eq } from "drizzle-orm";
import { agents, kpiSnapshots, reports } from "@/lib/db/schema";
import { automations } from "@/lib/automations";
import { measurePacks } from "@/lib/audit/collect";
import { mergeSnapshots } from "@/lib/connectors/registry";
import { runEval } from "@/lib/evals/harness";
import { loadDatasetRows } from "@/lib/harness/datasets";
import { AUDIT_PACKS } from "@/lib/packs";
import { budgetStatuses, monthStart } from "@/lib/governance/budget";
import type { StateOfWorkContent } from "@/lib/harness/nodes/diagnose";
import { ModelKeyError, orgModel } from "@/lib/harness/context";
import type { HarnessContext } from "@/lib/harness/types";
import { pct } from "@/lib/format";
import { raiseAlert } from "./alerts";
import { driftOf, type Sample } from "./drift";

/** Same gate a new automation must pass (lib/harness/nodes/delivery.ts). */
export const MIN_PASS_RATE = 0.9;

type Ctx = Pick<HarnessContext, "db" | "actor" | "connectors" | "now">;

async function baselineOf(
  ctx: Ctx,
): Promise<{ version: number; values: Map<string, Sample> } | null> {
  const [row] = await ctx.db
    .select({ version: reports.version, content: reports.content })
    .from(reports)
    .where(and(eq(reports.orgId, ctx.actor.orgId), eq(reports.kind, "state_of_work")))
    .orderBy(desc(reports.version))
    .limit(1);
  if (!row) return null;
  const values = new Map<string, Sample>();
  for (const p of (row.content as StateOfWorkContent).processes) {
    for (const i of p.indicators) {
      // reports written before sample sizes were stored cannot be a baseline
      if (i.sampleSize !== undefined) values.set(i.id, { value: i.value, n: i.sampleSize });
    }
  }
  return { version: row.version, values };
}

/**
 * Daily check, code only (no model call): re-measures the pack KPIs, compares
 * them with the latest State of Work and re-runs the eval of active agents on
 * the current labeled data. Safe to repeat: snapshots and alerts are keyed.
 */
export async function checkKpis(ctx: Ctx): Promise<{ kpis: number; alerts: number }> {
  const { db, actor } = ctx;
  const orgId = actor.orgId;
  const now = ctx.now();
  const capturedOn = now.toISOString().slice(0, 10);
  const month = monthStart(now).toISOString().slice(0, 7);
  let raised = 0;
  let kpis = 0;

  const snapshot = mergeSnapshots(await Promise.all(ctx.connectors.map((c) => c.snapshot())));
  const [baseline, measured] = await Promise.all([baselineOf(ctx), measurePacks(ctx, snapshot)]);

  for (const pack of AUDIT_PACKS) {
    const m = measured.get(pack.key);
    for (const def of m ? pack.indicators : []) {
      const value = m!.values[def.id];
      if (value === undefined) continue;
      const base = baseline?.values.get(def.id) ?? null;
      const { status } = driftOf(base, { value, n: m!.sampleSize }, def.higherIsBetter);
      const row = {
        value: String(value),
        sampleSize: m!.sampleSize,
        baseline: base ? String(base.value) : null,
        baselineVersion: base ? baseline!.version : null,
        status,
      };
      await db
        .insert(kpiSnapshots)
        .values({ orgId, kpi: def.id, capturedOn, ...row })
        .onConflictDoUpdate({
          target: [kpiSnapshots.orgId, kpiSnapshots.kpi, kpiSnapshots.capturedOn],
          set: row,
        });
      kpis++;
      if (status === "worse") {
        const isNew = await raiseAlert(db, orgId, {
          kind: "kpi_drift",
          severity: "warning",
          title: `${def.name} piorou`,
          message: `${pct(base!.value)} no State of Work v${baseline!.version} → ${pct(value)} agora (${m!.sampleSize} registros).`,
          dedupeKey: `kpi:${def.id}:v${baseline!.version}`,
        });
        if (isNew) raised++;
      }
    }
  }

  const active = await db
    .select({ id: agents.id, key: agents.automationKey })
    .from(agents)
    .where(and(eq(agents.orgId, orgId), eq(agents.status, "active")));
  for (const key of new Set(active.map((a) => a.key))) {
    const automation = automations[key];
    if (!automation?.labels) continue;
    const rows = await loadDatasetRows(ctx, snapshot, automation.labels.matches);
    const cases = automation.labels.toCases(rows);
    if (cases.length === 0) continue;
    const { passRate } = runEval({ automation, cases, k: 1 });
    const row = {
      value: String(passRate),
      sampleSize: cases.length,
      baseline: String(MIN_PASS_RATE),
      baselineVersion: null,
      status: passRate >= MIN_PASS_RATE ? ("ok" as const) : ("worse" as const),
    };
    await db
      .insert(kpiSnapshots)
      .values({ orgId, kpi: `pass_rate:${key}`, capturedOn, ...row })
      .onConflictDoUpdate({
        target: [kpiSnapshots.orgId, kpiSnapshots.kpi, kpiSnapshots.capturedOn],
        set: row,
      });
    kpis++;
    if (passRate < MIN_PASS_RATE) {
      const isNew = await raiseAlert(db, orgId, {
        kind: "agent_quality",
        severity: "critical",
        title: `Agente abaixo do gate de qualidade: ${automation.name}`,
        message: `Acerto de ${pct(passRate)} em ${cases.length} casos rotulados; o mínimo é ${pct(MIN_PASS_RATE)}. Pause o agente em Agentes até revisar as falhas.`,
        dedupeKey: `quality:${key}:${month}`,
      });
      if (isNew) raised++;
    }
  }

  // An unreadable org key blocks its calls, not the rest of the check. The
  // platform's cap does not apply then: those calls are never ours to pay.
  const model = await orgModel(db, orgId).catch((e) => {
    if (e instanceof ModelKeyError) return null;
    throw e;
  });
  if (!model) {
    const isNew = await raiseAlert(db, orgId, {
      kind: "monitor_error",
      severity: "critical",
      title: "Chave de modelo ilegível",
      message: "Não foi possível ler a chave de modelo da empresa, e as chamadas de IA estão paradas. Cadastre a chave de novo em Modelos.",
      dedupeKey: `model-key:${month}`,
    });
    if (isNew) raised++;
  }
  const platformBilled = model?.platformBilled ?? false;
  for (const b of await budgetStatuses(db, orgId, { now, platformBilled })) {
    if (b.status === "ok") continue;
    const over = b.status === "estourado";
    const isNew = await raiseAlert(db, orgId, {
      kind: "budget",
      severity: over ? "critical" : "warning",
      title: `Orçamento de LLM ${over ? "atingido" : "perto do limite"}: ${b.department}`,
      message: `US$ ${b.spendUsd.toFixed(2)} de US$ ${b.limitUsd.toFixed(2)} no mês.${over ? " Novas chamadas de modelo estão bloqueadas." : ""}`,
      dedupeKey: `budget:${b.department}:${month}:${b.status}`,
    });
    if (isNew) raised++;
  }
  return { kpis, alerts: raised };
}
