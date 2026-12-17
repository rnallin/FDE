process.env.DATABASE_URL = "pglite:memory";
process.env.ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
delete process.env.ANTHROPIC_API_KEY;
delete process.env.OPENAI_API_KEY;

import { describe, it, expect, beforeAll } from "vitest";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import {
  organization,
  briefings,
  connectors,
  apiKeys,
  runs,
  agents,
} from "@/lib/db/schema";
import { encrypt } from "@/lib/governance/crypto";
import { generateApiKey } from "@/lib/services/team";
import { getApiActor, sha256 } from "@/lib/session";
import {
  startAudit,
  decideApproval,
  askFde,
} from "@/lib/services/runs";
import { lastSentPrompt, clearSentPrompts } from "@/lib/agent/model";
import type { Actor } from "@/lib/governance/rbac";
import type { RunState } from "@/lib/harness/types";

const ORG = "org-svc";
const owner: Actor = { id: "u1", type: "user", orgId: ORG, role: "owner" };
let briefingId: string;

beforeAll(async () => {
  const { db } = await getDb();
  await db.insert(organization).values({ id: ORG, name: "Svc", slug: "svc" });
  const [b] = await db
    .insert(briefings)
    .values({ orgId: ORG, companyName: "Svc Co", answers: { hourlyCostBrl: 85 } })
    .returning();
  briefingId = b.id;
  await db.insert(connectors).values({
    orgId: ORG,
    type: "demo",
    name: "demo",
    configEncrypted: encrypt("{}"),
  });
});

describe("getApiActor", () => {
  it("accepts valid key, rejects revoked/unknown", async () => {
    const { db } = await getDb();
    const { token, hash, prefix } = generateApiKey();
    await db.insert(apiKeys).values({
      orgId: ORG,
      name: "k1",
      keyHash: hash,
      prefix,
      role: "admin",
      createdBy: "u1",
    });
    const req = new Request("http://x", {
      headers: { authorization: `Bearer ${token}` },
    });
    const actor = await getApiActor(req);
    expect(actor?.orgId).toBe(ORG);
    expect(actor?.type).toBe("api_key");
    expect(actor?.role).toBe("admin");

    await expect(
      getApiActor(
        new Request("http://x", {
          headers: { authorization: "Bearer fwd_wrong" },
        }),
      ),
    ).resolves.toBeNull();

    const { db: db2 } = await getDb();
    await db2
      .update(apiKeys)
      .set({ revokedAt: new Date() })
      .where(eq(apiKeys.keyHash, sha256(token)));
    await expect(
      getApiActor(
        new Request("http://x", {
          headers: { authorization: `Bearer ${token}` },
        }),
      ),
    ).resolves.toBeNull();
  });
});

describe("service layer", () => {
  it("decideApproval resumes the run to done", async () => {
    const run = await startAudit(owner, briefingId);
    expect(run.status).toBe("awaiting_approval");
    let state = run.state as RunState;
    await decideApproval(owner, state.pendingApprovalId!, "approve");
    const { db } = await getDb();
    let [r] = await db.select().from(runs).where(eq(runs.id, run.id));
    expect(r.status).toBe("awaiting_approval");
    state = r.state as RunState;
    await decideApproval(owner, state.pendingApprovalId!, "approve");
    [r] = await db.select().from(runs).where(eq(runs.id, run.id));
    expect(r.status).toBe("done");
    const [agent] = await db.select().from(agents).where(eq(agents.orgId, ORG));
    expect(agent.status).toBe("active");
  });

  it("askFde answers the keyword routes with real numbers and no raw PII", async () => {
    clearSentPrompts();
    const r1 = await askFde(owner, "Onde estão meus gargalos?");
    expect(r1.answer).toMatch(/loop|gargalo/i);
    const r2 = await askFde(owner, "Qual o ROI até agora?");
    expect(r2.answer).toMatch(/\d+.*h|R\$/);
    const r3 = await askFde(owner, "O que devo automatizar primeiro?");
    expect(r3.answer).toMatch(/R\$/);
    const sent = lastSentPrompt();
    expect(sent).toBeDefined();
    // the run data contains no raw PII patterns
    expect(sent!.prompt).not.toMatch(/[\w.+-]+@[\w-]+\.[\w-]+/);
  });
});
