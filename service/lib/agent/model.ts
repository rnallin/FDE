import type { z } from "zod";
import type { Db } from "@/lib/db/client";
import { usageEvents } from "@/lib/db/schema";
import { redact, restore } from "@/lib/governance/pii";

export type Task = "reason" | "classify";

export interface ModelUsage {
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  model: string;
  latencyMs: number;
}

export interface ModelPort {
  name: string;
  generateObject<T>(args: {
    task: Task;
    schema: z.ZodType<T>;
    system: string;
    prompt: string;
    mock: () => T;
    db?: Db;
    orgId?: string;
    runId?: string;
  }): Promise<{ object: T; usage: ModelUsage }>;
}

export interface SentPrompt {
  system: string;
  prompt: string;
}

// Test hook: the exact provider-bound prompt after PII redaction.
const sentPrompts: SentPrompt[] = [];
export function lastSentPrompt(): SentPrompt | undefined {
  return sentPrompts[sentPrompts.length - 1];
}
export function clearSentPrompts(): void {
  sentPrompts.length = 0;
}

function restoreStrings<T>(value: T, vault: Map<string, string>): T {
  if (typeof value === "string") return restore(value, vault) as T;
  if (Array.isArray(value))
    return value.map((v) => restoreStrings(v, vault)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = restoreStrings(v, vault);
    }
    return out as T;
  }
  return value;
}

const COST_PER_MTOK: Record<string, { in: number; out: number }> = {
  "claude-sonnet-4-5": { in: 3, out: 15 },
  "claude-haiku-4-5": { in: 1, out: 5 },
  "gpt-4.1": { in: 2, out: 8 },
  "gpt-4.1-mini": { in: 0.4, out: 1.6 },
};

function estimateCost(model: string, input: number, output: number): number {
  const c = COST_PER_MTOK[model] ?? { in: 1, out: 4 };
  return (input * c.in + output * c.out) / 1_000_000;
}

async function recordUsage(
  db: Db | undefined,
  orgId: string | undefined,
  runId: string | undefined,
  u: ModelUsage,
): Promise<void> {
  if (!db || !orgId) return;
  await db.insert(usageEvents).values({
    orgId,
    runId: runId ?? null,
    kind: "llm",
    model: u.model,
    inputTokens: u.inputTokens,
    outputTokens: u.outputTokens,
    costUsd: String(u.costUsd),
    latencyMs: u.latencyMs,
  });
}

function mockModel(): ModelPort {
  return {
    name: "mock",
    async generateObject(args) {
      const r = redact(args.prompt);
      sentPrompts.push({ system: args.system, prompt: r.text });
      const object = restoreStrings(args.mock(), r.vault);
      const usage: ModelUsage = {
        inputTokens: Math.ceil((args.system.length + r.text.length) / 4),
        outputTokens: Math.ceil(JSON.stringify(object).length / 4),
        costUsd: 0,
        model: "mock",
        latencyMs: 0,
      };
      await recordUsage(args.db, args.orgId, args.runId, usage);
      return { object, usage };
    },
  };
}

function sdkModel(
  provider: "anthropic" | "openai",
  models: Record<Task, string>,
  apiKey?: string,
): ModelPort {
  return {
    name: provider,
    async generateObject(args) {
      const r = redact(args.prompt);
      sentPrompts.push({ system: args.system, prompt: r.text });
      const modelId = models[args.task];
      const started = Date.now();
      let object: unknown;
      let inputTokens = 0;
      let outputTokens = 0;
      if (provider === "anthropic") {
        const { createAnthropic, anthropic } = await import("@ai-sdk/anthropic");
        const { generateObject } = await import("ai");
        const p = apiKey ? createAnthropic({ apiKey }) : anthropic;
        const res = await generateObject({
          model: p(modelId),
          schema: args.schema,
          system: args.system,
          prompt: r.text,
        });
        object = res.object;
        inputTokens = res.usage.inputTokens ?? 0;
        outputTokens = res.usage.outputTokens ?? 0;
      } else {
        const { createOpenAI, openai } = await import("@ai-sdk/openai");
        const { generateObject } = await import("ai");
        const p = apiKey ? createOpenAI({ apiKey }) : openai;
        const res = await generateObject({
          model: p(modelId),
          schema: args.schema,
          system: args.system,
          prompt: r.text,
        });
        object = res.object;
        inputTokens = res.usage.inputTokens ?? 0;
        outputTokens = res.usage.outputTokens ?? 0;
      }
      const restored = restoreStrings(object, r.vault) as never;
      const usage: ModelUsage = {
        inputTokens,
        outputTokens,
        costUsd: estimateCost(modelId, inputTokens, outputTokens),
        model: modelId,
        latencyMs: Date.now() - started,
      };
      await recordUsage(args.db, args.orgId, args.runId, usage);
      return { object: restored, usage };
    },
  };
}

export interface OrgModelConfig {
  provider?: "anthropic" | "openai" | null;
  apiKey?: string | null;
  reason?: string | null;
  classify?: string | null;
}

export function getModel(org?: OrgModelConfig): ModelPort {
  const reason = org?.reason || process.env.MODEL_REASON;
  const classify = org?.classify || process.env.MODEL_CLASSIFY;
  if (org?.provider && org.apiKey) {
    return sdkModel(org.provider, {
      reason: reason ?? (org.provider === "anthropic" ? "claude-sonnet-4-5" : "gpt-4.1"),
      classify:
        classify ??
        (org.provider === "anthropic" ? "claude-haiku-4-5" : "gpt-4.1-mini"),
    }, org.apiKey);
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return sdkModel("anthropic", {
      reason: reason ?? "claude-sonnet-4-5",
      classify: classify ?? "claude-haiku-4-5",
    });
  }
  if (process.env.OPENAI_API_KEY) {
    return sdkModel("openai", {
      reason: reason ?? "gpt-4.1",
      classify: classify ?? "gpt-4.1-mini",
    });
  }
  return mockModel();
}
