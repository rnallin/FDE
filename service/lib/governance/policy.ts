import { z } from "zod";
import { redact } from "./pii";

export const ruleSchema = z.object({
  effect: z.enum(["deny", "require_approval", "allow"]),
  when: z.object({
    toolKind: z.enum(["read", "write"]).optional(),
    systems: z.array(z.string()).optional(),
    toolNames: z.array(z.string()).optional(),
    minValueBrl: z.number().optional(),
    containsPii: z.boolean().optional(),
    outsideBusinessHours: z.boolean().optional(),
    autonomyLevels: z.array(z.number().int().min(1).max(3)).optional(),
  }),
  reason: z.string().min(3),
});
export type PolicyRule = z.infer<typeof ruleSchema>;

export interface PolicyLike {
  id: string;
  name: string;
  enabled: boolean;
  rule: unknown;
}

export interface ActionContext {
  tool: string;
  kind: "read" | "write";
  system?: string;
  args: Record<string, unknown>;
  autonomyLevel: number;
  now: Date;
}

export type PolicyEffect = "allow" | "require_approval" | "deny";

export interface PolicyEvaluation {
  effect: PolicyEffect;
  matched: Array<{
    policyId: string;
    name: string;
    effect: PolicyEffect;
    reason: string;
  }>;
  explanation: string;
}

export function outsideBusinessHours(now: Date): boolean {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    hour: "numeric",
    hour12: false,
    weekday: "short",
  }).formatToParts(now);
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const weekday = parts.find((p) => p.type === "weekday")?.value ?? "";
  if (weekday === "Sat" || weekday === "Sun") return true;
  return hour < 8 || hour >= 18;
}

function whenMatches(
  when: PolicyRule["when"],
  action: ActionContext,
  piiFound: boolean,
): boolean {
  if (when.toolKind && when.toolKind !== action.kind) return false;
  if (
    when.systems &&
    !when.systems.some(
      (s) => s.toLowerCase() === (action.system ?? "").toLowerCase(),
    )
  )
    return false;
  if (
    when.toolNames &&
    !when.toolNames.some((t) => t.toLowerCase() === action.tool.toLowerCase())
  )
    return false;
  if (
    when.minValueBrl !== undefined &&
    Number(action.args.valueBrl ?? 0) < when.minValueBrl
  )
    return false;
  if (when.containsPii === true && !piiFound) return false;
  if (when.containsPii === false && piiFound) return false;
  if (when.outsideBusinessHours && !outsideBusinessHours(action.now))
    return false;
  if (
    when.autonomyLevels &&
    !when.autonomyLevels.includes(action.autonomyLevel)
  )
    return false;
  return true;
}

const RANK: Record<PolicyEffect, number> = {
  deny: 3,
  require_approval: 2,
  allow: 1,
};

export function evaluatePolicies(
  policies: PolicyLike[],
  action: ActionContext,
): PolicyEvaluation {
  const { counts } = redact(JSON.stringify(action.args));
  const piiFound = Object.keys(counts).length > 0;
  const matched: PolicyEvaluation["matched"] = [];
  for (const p of policies) {
    if (!p.enabled) continue;
    const parsed = ruleSchema.safeParse(p.rule);
    if (!parsed.success) continue;
    if (!whenMatches(parsed.data.when, action, piiFound)) continue;
    matched.push({
      policyId: p.id,
      name: p.name,
      effect: parsed.data.effect,
      reason: parsed.data.reason,
    });
  }
  const best = matched.reduce<PolicyEffect | null>(
    (acc, m) => (acc === null || RANK[m.effect] > RANK[acc] ? m.effect : acc),
    null,
  );
  const effect =
    best ?? (action.kind === "write" ? "require_approval" : "allow");
  const explanation = matched.length
    ? `Políticas aplicadas: ${matched
        .filter((m) => m.effect === effect || RANK[m.effect] === RANK[effect])
        .map((m) => `"${m.name}" (${m.effect}: ${m.reason})`)
        .join("; ")}.`
    : `Nenhuma política correspondeu — regra padrão: ${effect === "allow" ? "permitido" : "requer aprovação humana"}.`;
  return { effect, matched, explanation };
}

export function decideAction(opts: {
  tool: string;
  kind: "read" | "write";
  system?: string;
  args: Record<string, unknown>;
  agent: { autonomyLevel: number; allowedActions: unknown };
  policies: PolicyLike[];
  now: Date;
}): PolicyEvaluation & { reasons: string[] } {
  const { agent, policies, now } = opts;
  const action: ActionContext = {
    tool: opts.tool,
    kind: opts.kind,
    system: opts.system,
    args: opts.args,
    autonomyLevel: agent.autonomyLevel,
    now,
  };
  if (opts.kind === "read") {
    const ev = evaluatePolicies(policies, action);
    return { ...ev, reasons: ev.matched.map((m) => m.reason) };
  }
  if (agent.autonomyLevel === 1) {
    const allowed = Array.isArray(agent.allowedActions)
      ? (agent.allowedActions as string[])
      : [];
    if (allowed.includes(opts.tool)) {
      return {
        effect: "allow",
        matched: [],
        explanation: `Nível 1: ferramenta "${opts.tool}" está na lista de ações pré-aprovadas.`,
        reasons: ["allowlist L1"],
      };
    }
    return {
      effect: "deny",
      matched: [],
      explanation: `Nível 1: ferramenta "${opts.tool}" não está na lista de ações pré-aprovadas — negado.`,
      reasons: ["fora da allowlist L1"],
    };
  }
  if (agent.autonomyLevel === 3) {
    const ev = evaluatePolicies(policies, action);
    return { ...ev, reasons: ev.matched.map((m) => m.reason) };
  }
  // Level 2: every write requires human approval unless a policy denies outright.
  const ev = evaluatePolicies(policies, action);
  if (ev.effect === "deny") {
    return { ...ev, reasons: ev.matched.map((m) => m.reason) };
  }
  return {
    effect: "require_approval",
    matched: ev.matched,
    explanation: ev.matched.length
      ? ev.explanation
      : "Nível 2: toda escrita requer aprovação humana (regra padrão).",
    reasons: ev.matched.length
      ? ev.matched.map((m) => m.reason)
      : ["L2: escrita requer aprovação"],
  };
}
