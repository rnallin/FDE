import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import {
  GATEWAY_DEFAULTS,
  clearSentPrompts,
  createRoutedModel,
  estimateCost,
  gatewayCost,
  getModel,
  lastSentPrompt,
  type ModelDriver,
} from "@/lib/agent/model";

const VALID_CPF = "529.982.247-25";

const QUESTIONS = {
  stage: {
    type: "choice",
    instructions: "Em que fase SPIN o vendedor está?",
    criteria: { situation: null, problem: null, implication: null, need: null },
  },
  pain: {
    type: "score",
    instructions: "Quão clara está a dor do cliente?",
    criteria: ["ausente", "vaga", "clara"],
  },
  champion: { type: "boolean", instructions: "Há um campeão identificado?" },
} as const;

type Call = { kind: "decide" | "object"; modelId: string; text: string };

function fakeDriver(opts: { decideFails?: boolean; decideInvalid?: boolean } = {}) {
  const calls: Call[] = [];
  const driver: ModelDriver = {
    async generateObject({ modelId, prompt }) {
      calls.push({ kind: "object", modelId, text: prompt });
      const object = prompt.includes("PERGUNTAS:")
        ? {
            stage: { choice: "problem" },
            pain: { score: 7 }, // out of range on purpose: must be clamped
            champion: { probability: 0.8 },
          }
        : { note: "contato [EMAIL_1]" };
      return { object, inputTokens: 1000, outputTokens: 100 };
    },
    async decide({ modelId, state }) {
      calls.push({ kind: "decide", modelId, text: state });
      if (opts.decideFails) throw new Error("waitlist");
      return {
        answers: {
          stage: { type: "choice", choice: opts.decideInvalid ? "nonsense" : "implication" },
          pain: { type: "score", score: 2 },
          champion: { type: "boolean", probability: 0.1 },
        },
        inputTokens: 500,
        outputTokens: 10,
        costUsd: 0.0002,
      };
    },
  };
  return { driver, calls };
}

const savedEnv = { ...process.env };
afterEach(() => {
  process.env = { ...savedEnv };
  clearSentPrompts();
});

describe("model routing via Gateway (mocked driver)", () => {
  it("decide uses the decision model and never sends raw PII", async () => {
    const { driver, calls } = fakeDriver();
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver);
    const { answers, usage } = await model.decide({
      state: `Cliente joao@empresa.com, CPF ${VALID_CPF}, reclamou do fechamento.`,
      questions: QUESTIONS,
      mock: () => {
        throw new Error("mock must not run");
      },
    });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ kind: "decide", modelId: "typesafe-ai/jev" });
    expect(calls[0].text).not.toContain("joao@empresa.com");
    expect(calls[0].text).not.toContain(VALID_CPF);
    expect(answers.stage.choice).toBe("implication");
    expect(answers.pain.score).toBe(2);
    expect(usage).toMatchObject({ model: "typesafe-ai/jev", costUsd: 0.0002 });
  });

  it("decide falls back to Claude Haiku 5.5 when the decision model fails", async () => {
    const { driver, calls } = fakeDriver({ decideFails: true });
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver);
    const { answers, usage } = await model.decide({
      state: "Reunião de descoberta com o controller.",
      questions: QUESTIONS,
      mock: () => {
        throw new Error("mock must not run");
      },
    });
    expect(calls.map((c) => c.kind)).toEqual(["decide", "object"]);
    expect(calls[1].modelId).toBe("anthropic/claude-haiku-5.5");
    expect(answers.stage).toEqual({ type: "choice", choice: "problem" });
    expect(answers.pain).toEqual({ type: "score", score: 2 }); // clamped from 7
    expect(answers.champion).toEqual({ type: "boolean", probability: 0.8 });
    expect(usage.model).toBe("anthropic/claude-haiku-5.5");
    expect(usage.costUsd).toBeCloseTo(estimateCost("anthropic/claude-haiku-5.5", 1000, 100));
  });

  it("reason routes to Claude Sonnet 5.5 and restores PII in the result", async () => {
    const { driver, calls } = fakeDriver();
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver);
    const { object } = await model.generateObject({
      task: "reason",
      schema: z.object({ note: z.string() }),
      system: "sys",
      prompt: "Contato: joao@empresa.com",
      mock: () => ({ note: "x" }),
    });
    expect(calls[0].modelId).toBe("anthropic/claude-sonnet-5.5");
    expect(calls[0].text).toContain("[EMAIL_1]");
    expect(object.note).toBe("contato joao@empresa.com");
  });
});

describe("getModel precedence", () => {
  it("uses the Gateway when AI_GATEWAY_API_KEY is set", () => {
    delete process.env.ANTHROPIC_API_KEY;
    process.env.AI_GATEWAY_API_KEY = "test-not-a-real-key";
    expect(getModel().name).toBe("gateway");
  });

  it("org provider + key wins over the Gateway", () => {
    process.env.AI_GATEWAY_API_KEY = "test-not-a-real-key";
    expect(getModel({ provider: "anthropic", apiKey: "test-org-key" }).name).toBe(
      "anthropic",
    );
  });

  it("falls back to mock without keys; mock decide redacts the state", async () => {
    delete process.env.AI_GATEWAY_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    delete process.env.OPENAI_API_KEY;
    const model = getModel();
    expect(model.name).toBe("mock");
    const { answers, usage } = await model.decide({
      state: `CPF ${VALID_CPF}`,
      questions: QUESTIONS,
      mock: () => ({
        stage: { type: "choice", choice: "need" },
        pain: { type: "score", score: 1 },
        champion: { type: "boolean", probability: 0.5 },
      }) as const,
    });
    expect(answers.stage.choice).toBe("need");
    expect(usage.costUsd).toBe(0);
    expect(lastSentPrompt()!.prompt).not.toContain(VALID_CPF);
    expect(lastSentPrompt()!.prompt).toContain("[CPF_1]");
  });
});

describe("cost", () => {
  it("prefers the Gateway-reported cost and prices unknown models conservatively", () => {
    expect(gatewayCost({ gateway: { cost: "0.0012" } })).toBeCloseTo(0.0012);
    expect(gatewayCost({ gateway: {} })).toBeUndefined();
    expect(gatewayCost(undefined)).toBeUndefined();
    expect(estimateCost("claude-sonnet-5-5", 1_000_000, 1_000_000)).toBe(12);
    expect(estimateCost("unknown/model", 1_000_000, 0)).toBe(4);
  });
});

describe("native decide answers", () => {
  it("are validated: an invalid choice falls back to the fallback model", async () => {
    const { driver, calls } = fakeDriver({ decideInvalid: true });
    const model = createRoutedModel("gateway", GATEWAY_DEFAULTS, driver);
    const { answers } = await model.decide({
      state: "fechamento atrasa",
      questions: QUESTIONS,
      mock: () => {
        throw new Error("mock must not run");
      },
    });
    expect(calls.map((c) => c.modelId)).toEqual([
      "typesafe-ai/jev",
      "anthropic/claude-haiku-5.5",
    ]);
    expect(answers.stage.choice).toBe("problem");
    expect(answers.pain.score).toBe(2); // clamped from the fallback's 7
  });
});
