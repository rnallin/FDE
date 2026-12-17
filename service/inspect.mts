import { createDb } from "@/lib/db/client";
import { runs, runSteps, approvals, orgLearnings } from "@/lib/db/schema";
const h = await createDb("pglite:./.data/e2e");
const db = h.db;
for (const r of await db.select().from(runs))
  console.log("RUN", r.status, r.currentNode, JSON.stringify((r.state as { log?: string[] }).log));
for (const s of await db.select().from(runSteps))
  console.log("STEP", s.node, s.status, s.error ?? "", JSON.stringify((s.output as { summary?: string })?.summary ?? ""));
for (const a of await db.select().from(approvals))
  console.log("APPR", a.status, a.subjectType, a.summary);
for (const l of await db.select().from(orgLearnings))
  console.log("LEARN", l.kind, l.content);
await h.close();
