import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { eq } from "drizzle-orm";
import {
  requestApproval,
  decide,
  expireStale,
} from "@/lib/governance/approvals";
import { ForbiddenError } from "@/lib/governance/rbac";
import { auditLog } from "@/lib/db/schema";
import { testDb, actor, type Db } from "./helpers";
import type { DbHandle } from "@/lib/db/client";

let handle: DbHandle;
let db: Db;
const owner = actor();
const viewer = actor({ role: "viewer", id: "viewer-1" });

beforeAll(async () => {
  handle = await testDb();
  db = handle.db;
});
afterAll(() => handle.close());

describe("approvals", () => {
  it("creates with 24h expiry and audits", async () => {
    const now = new Date("2026-11-01T00:00:00Z");
    const a = await requestApproval(db, owner, {
      subjectType: "plan",
      subjectId: "opp-1",
      summary: "plan",
      now,
    });
    expect(a.status).toBe("pending");
    expect(a.expiresAt.getTime() - now.getTime()).toBe(24 * 3600 * 1000);
  });

  it("decide is idempotent", async () => {
    const a = await requestApproval(db, owner, {
      subjectType: "plan",
      subjectId: "opp-2",
      summary: "plan2",
    });
    const first = await decide(db, owner, a.id, "approve");
    expect(first.status).toBe("approved");
    const again = await decide(db, owner, a.id, "reject");
    expect(again.status).toBe("approved"); // unchanged, no overwrite
    expect(again.decidedBy).toBe(first.decidedBy);
  });

  it("viewer cannot decide", async () => {
    const a = await requestApproval(db, owner, {
      subjectType: "plan",
      subjectId: "opp-3",
      summary: "plan3",
    });
    await expect(decide(db, viewer, a.id, "approve")).rejects.toThrow(
      ForbiddenError,
    );
  });

  it("decide on expired marks expired", async () => {
    const now = new Date("2026-11-01T00:00:00Z");
    const a = await requestApproval(db, owner, {
      subjectType: "action",
      subjectId: "opp-4",
      summary: "act",
      now,
      ttlMs: 1000,
    });
    const res = await decide(
      db,
      owner,
      a.id,
      "approve",
      new Date(now.getTime() + 10_000),
    );
    expect(res.status).toBe("expired");
  });

  it("expireStale marks pending past expiry", async () => {
    const now = new Date("2026-11-02T00:00:00Z");
    await requestApproval(db, owner, {
      subjectType: "plan",
      subjectId: "opp-5",
      summary: "stale",
      now,
      ttlMs: 1000,
    });
    const n = await expireStale(db, owner, new Date(now.getTime() + 60_000));
    expect(n).toBeGreaterThanOrEqual(1);
  });

  it("audit rows are written", async () => {
    const rows = await db.select().from(auditLog).where(eq(auditLog.orgId, owner.orgId));
    const actions = rows.map((r) => r.action);
    expect(actions).toContain("approval.requested");
    expect(actions).toContain("approval.approved");
    expect(actions).toContain("approval.expired");
  });
});
