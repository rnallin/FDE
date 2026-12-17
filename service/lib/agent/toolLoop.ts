import type { z } from "zod";
import type { Connector, ToolDef } from "@/lib/connectors/types";
import type { Db } from "@/lib/db/client";
import type { Actor } from "@/lib/governance/rbac";
import { audit } from "@/lib/governance/audit";
import { requestApproval } from "@/lib/governance/approvals";
import { decideAction, type PolicyLike } from "@/lib/governance/policy";
import { detectInjection } from "@/lib/governance/injection";

export interface ToolCallResult {
  name: string;
  ok: boolean;
  output?: unknown;
  error?: string;
  pendingApprovalId?: string;
}

export interface ToolLoopSecurity {
  agent: { autonomyLevel: number; allowedActions: unknown };
  policies: PolicyLike[];
  db: Db;
  actor: Actor;
  now?: Date;
  runId?: string;
}

export interface ToolLoopOptions {
  connectors: Connector[];
  allowlist?: Record<string, string[]>; // connectorId -> tool names
  maxSteps?: number;
  approveWrite?: (tool: ToolDef, args: unknown) => Promise<boolean>;
  security?: ToolLoopSecurity;
}

// Minimal read-focused tool loop: exposes connector tools, enforces
// read/write split via autonomy levels + policies, allowlist, step cap
// and prompt-injection quarantine on tool results.
export async function callTool(
  opts: ToolLoopOptions,
  connectorId: string,
  toolName: string,
  args: unknown,
): Promise<ToolCallResult> {
  const connector = opts.connectors.find((c) => c.id === connectorId);
  if (!connector) return { name: toolName, ok: false, error: "unknown connector" };
  const tools = await connector.listTools();
  const tool = tools.find((t) => t.name === toolName);
  if (!tool) return { name: toolName, ok: false, error: "unknown tool" };
  const allowed = opts.allowlist?.[connectorId];
  if (allowed && !allowed.includes(toolName)) {
    return { name: toolName, ok: false, error: "tool not allowlisted" };
  }

  const sec = opts.security;
  if (sec) {
    const decision = decideAction({
      tool: toolName,
      kind: tool.kind,
      system: connector.type,
      args: (args ?? {}) as Record<string, unknown>,
      agent: sec.agent,
      policies: sec.policies,
      now: sec.now ?? new Date(),
    });
    await audit(sec.db, sec.actor, "policy.evaluated", toolName, {
      connector: connector.type,
      kind: tool.kind,
      effect: decision.effect,
      explanation: decision.explanation,
      matched: decision.matched.map((m) => m.name),
      autonomyLevel: sec.agent.autonomyLevel,
    });
    if (decision.effect === "deny") {
      await audit(sec.db, sec.actor, "policy.blocked", toolName, {
        rationale: decision.explanation,
      });
      return {
        name: toolName,
        ok: false,
        error: `bloqueado por política: ${decision.explanation}`,
      };
    }
    if (decision.effect === "require_approval") {
      const approval = await requestApproval(sec.db, sec.actor, {
        subjectType: "action",
        subjectId: `${connector.type}/${toolName}`,
        summary: `Ação de escrita "${toolName}" em ${connector.type}: ${decision.explanation}`,
        payload: { tool: toolName, args, explanation: decision.explanation },
        runId: sec.runId,
      });
      return {
        name: toolName,
        ok: false,
        error: "escrita pausada aguardando aprovação humana",
        pendingApprovalId: approval.id,
      };
    }
  } else if (tool.kind === "write") {
    const approved = opts.approveWrite
      ? await opts.approveWrite(tool, args)
      : false;
    if (!approved) {
      return { name: toolName, ok: false, error: "write requires approval" };
    }
  }

  try {
    const output = await connector.callTool(toolName, args);
    const inj = detectInjection(
      typeof output === "string" ? output : JSON.stringify(output),
    );
    if (inj.flagged) {
      if (sec) {
        await audit(sec.db, sec.actor, "security.injection_detected", toolName, {
          connector: connector.type,
          score: inj.score,
          signals: inj.signals,
        });
      }
      return {
        name: toolName,
        ok: true,
        output:
          "[conteúdo suspeito de injeção de prompt — removido antes do modelo]",
      };
    }
    return { name: toolName, ok: true, output };
  } catch (e) {
    return { name: toolName, ok: false, error: String(e) };
  }
}

export function parseArgs<T>(schema: z.ZodType<T>, args: unknown): T {
  return schema.parse(args);
}
