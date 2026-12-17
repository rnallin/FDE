export type Role = "owner" | "admin" | "operator" | "viewer";
export type ActorType = "user" | "agent" | "api_key" | "system";

export interface Actor {
  id: string;
  type: ActorType;
  orgId: string;
  role: Role;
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
