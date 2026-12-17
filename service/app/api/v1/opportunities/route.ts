import { handle } from "@/lib/api";
import { listOpportunities } from "@/lib/services/runs";

export async function GET(req: Request) {
  const runId = new URL(req.url).searchParams.get("runId") ?? undefined;
  return handle(req, (actor) => listOpportunities(actor, runId));
}
