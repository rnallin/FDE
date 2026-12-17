import { createDb, type Db, type DbHandle } from "@/lib/db/client";
import type { Actor } from "@/lib/governance/rbac";
import { organization } from "@/lib/db/schema";

export const ORG_A = "org-a";
export const ORG_B = "org-b";

export function actor(over: Partial<Actor> = {}): Actor {
  return {
    id: "user-1",
    type: "user",
    orgId: ORG_A,
    role: "owner",
    ...over,
  };
}

export async function testDb(): Promise<DbHandle> {
  const handle = await createDb("pglite:memory", { migrate: true });
  await handle.db.insert(organization).values([
    { id: ORG_A, name: "Org A", slug: "org-a" },
    { id: ORG_B, name: "Org B", slug: "org-b" },
  ]);
  return handle;
}

export type { Db };
