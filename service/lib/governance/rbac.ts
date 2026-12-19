export type Role = "owner" | "admin" | "operator" | "viewer";
export type ActorType = "user" | "agent" | "api_key" | "system";

export interface Actor {
  id: string;
  type: ActorType;
  orgId: string;
  role: Role;
  /** Only for API keys: what the key may do on top of its role. */
  scopes?: ApiScope[];
}

/**
 * API key scopes (least privilege for the plugin and integrations):
 * - read: query reports, graph, opportunities, benchmarks;
 * - run:audit: start audit runs;
 * - score:calls: upload and score sales-call transcripts.
 * Approval decisions are never a scope: only a human user decides.
 */
export const API_SCOPES = ["read", "run:audit", "score:calls"] as const;
export type ApiScope = (typeof API_SCOPES)[number];

export function assertScope(actor: Actor, scope: ApiScope): void {
  if (actor.type !== "api_key") return;
  if (!actor.scopes?.includes(scope)) {
    throw new ForbiddenError(`API key lacks scope '${scope}'`);
  }
}

/** Approval decisions are human-only (AGENTS.md rule 1). */
export function assertHuman(actor: Actor): void {
  if (actor.type !== "user") {
    throw new ForbiddenError("approval decisions require a human user");
  }
}

export type Permission =
  | "org:manage"
  | "members:manage"
  | "connectors:manage"
  | "approvals:decide"
  | "runs:create"
  | "opportunities:update"
  | "policies:manage"
  | "read";

const ROLE_RANK: Record<Role, number> = {
  owner: 3,
  admin: 2,
  operator: 1,
  viewer: 0,
};

const PERMISSION_MIN_ROLE: Record<Permission, Role> = {
  "org:manage": "owner",
  "members:manage": "admin",
  "connectors:manage": "admin",
  "approvals:decide": "admin",
  "runs:create": "operator",
  "opportunities:update": "operator",
  "policies:manage": "admin",
  read: "viewer",
};

export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function can(role: Role, perm: Permission): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[PERMISSION_MIN_ROLE[perm]];
}

export function assertCan(actor: Actor, perm: Permission): void {
  if (!can(actor.role, perm)) {
    throw new ForbiddenError(
      `actor ${actor.id} (${actor.role}) lacks permission ${perm}`,
    );
  }
}

export function scoped(actor: Actor, orgId: string): void {
  if (actor.orgId !== orgId) {
    throw new ForbiddenError(
      `actor ${actor.id} cannot access org ${orgId}`,
    );
  }
}
