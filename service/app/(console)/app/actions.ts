"use server";

import { revalidatePath } from "next/cache";
import { getActor } from "@/lib/session";
import * as runsSvc from "@/lib/services/runs";
import * as connSvc from "@/lib/services/connectors";
import * as teamSvc from "@/lib/services/team";
import * as briefSvc from "@/lib/services/briefing";
import * as polSvc from "@/lib/services/policies";
import * as settingsSvc from "@/lib/services/settings";
import * as monitorSvc from "@/lib/services/monitoring";
import type { ApiScope, Role } from "@/lib/governance/rbac";

export async function startAuditAction() {
  const actor = await getActor();
  const run = await runsSvc.startAudit(actor);
  revalidatePath("/app");
  return { id: run.id, status: run.status };
}

export async function decideApprovalAction(id: string, decision: "approve" | "reject") {
  const actor = await getActor();
  const row = await runsSvc.decideApproval(actor, id, decision);
  revalidatePath("/app/approvals");
  revalidatePath("/app/runs");
  return { status: row.status };
}

export async function setAgentStatusAction(id: string, status: "active" | "paused") {
  const actor = await getActor();
  await runsSvc.setAgentStatus(actor, id, status);
  revalidatePath("/app/agents");
}

export async function createConnectorAction(input: {
  type: connSvc.ConnectorType;
  name: string;
  config?: unknown;
}) {
  const actor = await getActor();
  await connSvc.createConnector(actor, input);
  revalidatePath("/app/connectors");
}

export async function deleteConnectorAction(id: string) {
  const actor = await getActor();
  await connSvc.deleteConnector(actor, id);
  revalidatePath("/app/connectors");
}

export async function testConnectorAction(id: string) {
  const actor = await getActor();
  return connSvc.testConnector(actor, id);
}

export async function saveBriefingAction(input: Parameters<typeof briefSvc.saveBriefing>[1]) {
  const actor = await getActor();
  const row = await briefSvc.saveBriefing(actor, input);
  revalidatePath("/app/onboarding");
  return row.id;
}

export async function inviteMemberAction(email: string, role: Role) {
  const actor = await getActor();
  await teamSvc.inviteMember(actor, { email, role });
  revalidatePath("/app/settings/team");
}

export async function updateMemberRoleAction(memberId: string, role: Role) {
  const actor = await getActor();
  await teamSvc.updateMemberRole(actor, memberId, role);
  revalidatePath("/app/settings/team");
}

export async function removeMemberAction(memberId: string) {
  const actor = await getActor();
  await teamSvc.removeMember(actor, memberId);
  revalidatePath("/app/settings/team");
}

export async function createApiKeyAction(
  name: string,
  opts: { scopes?: ApiScope[]; expiresInDays?: number } = {},
) {
  const actor = await getActor();
  const row = await teamSvc.createApiKey(actor, { name, ...opts });
  revalidatePath("/app/settings/api-keys");
  return row;
}

export async function revokeApiKeyAction(id: string) {
  const actor = await getActor();
  await teamSvc.revokeApiKey(actor, id);
  revalidatePath("/app/settings/api-keys");
}

export async function askFdeAction(question: string) {
  const actor = await getActor();
  return runsSvc.askFde(actor, question);
}

export async function createPolicyAction(input: { name: string; rule: unknown }) {
  const actor = await getActor();
  await polSvc.createPolicy(actor, input);
  revalidatePath("/app/policies");
}

export async function updatePolicyAction(
  id: string,
  patch: { name?: string; enabled?: boolean; rule?: unknown },
) {
  const actor = await getActor();
  await polSvc.updatePolicy(actor, id, patch);
  revalidatePath("/app/policies");
}

export async function deletePolicyAction(id: string) {
  const actor = await getActor();
  await polSvc.deletePolicy(actor, id);
  revalidatePath("/app/policies");
}

export async function simulatePolicyAction(input: {
  tool: string;
  kind: "read" | "write";
  system?: string;
  args: Record<string, unknown>;
  autonomyLevel?: number;
}) {
  const actor = await getActor();
  return polSvc.simulatePolicy(actor, input);
}

export async function setAutonomyAction(
  agentId: string,
  level: 1 | 2 | 3,
  allowedActions?: string[],
) {
  const actor = await getActor();
  await polSvc.setAutonomyLevel(actor, agentId, level, allowedActions);
  revalidatePath("/app/agents");
}

export async function upsertBudgetAction(input: {
  department: string;
  monthlyLimitUsd: number;
  alertPct?: number;
}) {
  const actor = await getActor();
  await settingsSvc.upsertBudget(actor, input);
  revalidatePath("/app/roi");
}

export async function deleteBudgetAction(id: string) {
  const actor = await getActor();
  await settingsSvc.deleteBudget(actor, id);
  revalidatePath("/app/roi");
}

export async function saveMonitorAction(
  input: monitorSvc.MonitorInput,
): Promise<{ error?: string }> {
  const actor = await getActor();
  // Next hides thrown messages in production, so validation errors are returned
  const parsed = monitorSvc.monitorInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await monitorSvc.saveMonitor(actor, parsed.data);
  revalidatePath("/app/monitoring");
  return {};
}

export async function acknowledgeAlertAction(id: string) {
  const actor = await getActor();
  await monitorSvc.acknowledgeAlert(actor, id);
  revalidatePath("/app/monitoring");
}

export async function updateModelSettingsAction(input: {
  modelProvider?: "anthropic" | "openai" | null;
  modelKey?: string | null;
  modelReason?: string | null;
  modelClassify?: string | null;
  hourlyCostBrl?: number | null;
}) {
  const actor = await getActor();
  await settingsSvc.updateModelSettings(actor, input);
  revalidatePath("/app/settings/models");
}
