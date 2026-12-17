import { eq } from "drizzle-orm";
import { getActor } from "@/lib/session";
import { getDb } from "@/lib/db/client";
import { organization } from "@/lib/db/schema";
import { Sidebar } from "./sidebar";
import { Toaster } from "sonner";

const ROLE_LABEL: Record<string, string> = {
  owner: "Owner",
  admin: "Admin",
  operator: "Operator",
  viewer: "Viewer",
};

export default async function ConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getActor();
  const { db } = await getDb();
  const [org] = await db
    .select()
    .from(organization)
    .where(eq(organization.id, actor.orgId))
    .limit(1);

  return (
    <div className="flex min-h-screen bg-neutral-50">
      <Sidebar orgName={org?.name ?? "—"} role={ROLE_LABEL[actor.role] ?? actor.role} />
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
      <Toaster richColors position="bottom-right" />
    </div>
  );
}
