import { handle } from "@/lib/api";
import { listApprovals } from "@/lib/services/runs";

type Status = "pending" | "approved" | "rejected" | "expired";
const isStatus = (s: string): s is Status =>
  ["pending", "approved", "rejected", "expired"].includes(s);

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("status");
  const status = raw && isStatus(raw) ? raw : undefined;
  return handle(req, (actor) => listApprovals(actor, status));
}
