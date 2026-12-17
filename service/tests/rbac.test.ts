import { describe, it, expect } from "vitest";
import {
  can,
  assertCan,
  scoped,
  ForbiddenError,
  type Permission,
  type Role,
} from "@/lib/governance/rbac";
import { actor } from "./helpers";

const MATRIX: Record<Role, Permission[]> = {
  owner: [
    "org:manage",
    "members:manage",
    "connectors:manage",
    "approvals:decide",
    "runs:create",
    "opportunities:update",
    "read",
  ],
  admin: [
    "members:manage",
    "connectors:manage",
    "approvals:decide",
    "runs:create",
    "opportunities:update",
    "read",
  ],
  operator: ["runs:create", "opportunities:update", "read"],
  viewer: ["read"],
};

describe("rbac matrix", () => {
  for (const [role, perms] of Object.entries(MATRIX) as [Role, Permission[]][]) {
    it(`${role} allowed set`, () => {
      const all: Permission[] = [
        "org:manage",
        "members:manage",
        "connectors:manage",
        "approvals:decide",
        "runs:create",
        "opportunities:update",
        "read",
      ];
      for (const p of all) {
        expect(can(role, p)).toBe(perms.includes(p));
      }
    });
  }

  it("viewer cannot decide approvals", () => {
    expect(() =>
      assertCan(actor({ role: "viewer" }), "approvals:decide"),
    ).toThrow(ForbiddenError);
  });

  it("operator cannot decide approvals", () => {
    expect(() =>
      assertCan(actor({ role: "operator" }), "approvals:decide"),
    ).toThrow(ForbiddenError);
  });

  it("scoped() throws on cross-org access", () => {
    expect(() => scoped(actor({ orgId: "org-a" }), "org-b")).toThrow(
      ForbiddenError,
    );
    expect(() => scoped(actor({ orgId: "org-a" }), "org-a")).not.toThrow();
  });
});
