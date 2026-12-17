import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "../lib/db/client";
import {
  user,
  organization as organizationTable,
  member,
  connectors,
  briefings,
} from "../lib/db/schema";
import { encrypt } from "../lib/governance/crypto";
import { getAuth } from "../lib/auth";
import { policies } from "../lib/db/schema";
import { DEFAULT_POLICIES } from "../lib/services/policies";

const DEMO_EMAIL = "demo@forward.dev";
const DEMO_PASSWORD = "forward-demo-123";
const ORG_NAME = "Acme Distribuidora";

async function main() {
  const handle = await getDb();
  const db = handle.db;
  const auth = await getAuth();

  let [existing] = await db
    .select()
    .from(user)
    .where(eq(user.email, DEMO_EMAIL))
    .limit(1);

  if (!existing) {
    const res = await auth.api.signUpEmail({
      body: { email: DEMO_EMAIL, password: DEMO_PASSWORD, name: "Demo Owner" },
    });
    existing = res.user as unknown as typeof existing;
    console.log("created user", DEMO_EMAIL);
  } else {
    console.log("user already exists");
  }

  let [org] = await db
    .select()
    .from(organizationTable)
    .where(eq(organizationTable.slug, "acme-distribuidora"))
    .limit(1);
  if (!org) {
    const [created] = await db
      .insert(organizationTable)
      .values({
        id: crypto.randomUUID(),
        name: ORG_NAME,
        slug: "acme-distribuidora",
        createdAt: new Date(),
      })
      .returning();
    org = created;
    console.log("created org", ORG_NAME);
  }

  const [membership] = await db
    .select()
    .from(member)
    .where(eq(member.userId, existing.id))
    .limit(1);
  if (!membership) {
    await db.insert(member).values({
      id: crypto.randomUUID(),
      organizationId: org.id,
      userId: existing.id,
      role: "owner",
      createdAt: new Date(),
    });
    console.log("membership: owner");
  }

  const [conn] = await db
    .select()
    .from(connectors)
    .where(eq(connectors.orgId, org.id))
    .limit(1);
  if (!conn) {
    await db.insert(connectors).values({
      orgId: org.id,
      type: "demo",
      name: "Acme demo (shared/cases)",
      configEncrypted: encrypt(JSON.stringify({})),
      mode: "read",
    });
    console.log("created demo connector");
  }

  const [briefing] = await db
    .select()
    .from(briefings)
    .where(eq(briefings.orgId, org.id))
    .limit(1);
  if (!briefing) {
    await db.insert(briefings).values({
      orgId: org.id,
      companyName: ORG_NAME,
      industry: "Distribuição",
      headcount: 120,
      pains:
        "propostas lentas, triagem de suporte manual, pedidos urgentes perdidos",
      goals: "reduzir tempo de cotação, automatizar triagem, priorizar pedidos",
      answers: { hourlyCostBrl: 85 },
      createdBy: existing.id,
    });
    console.log("created briefing");
  }

  const [pol] = await db
    .select()
    .from(policies)
    .where(eq(policies.orgId, org.id))
    .limit(1);
  if (!pol) {
    for (const p of DEFAULT_POLICIES) {
      await db.insert(policies).values({
        orgId: org.id,
        name: p.name,
        rule: p.rule,
        createdBy: existing.id,
      });
    }
    console.log("created default policies");
  }

  console.log("seed done");
  await handle.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
