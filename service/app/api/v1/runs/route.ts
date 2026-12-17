import { z } from "zod";
import { handle } from "@/lib/api";
import { startAudit, listRuns } from "@/lib/services/runs";

export const maxDuration = 300;

const bodySchema = z.object({ briefingId: z.string().optional() });

export async function GET(req: Request) {
  return handle(req, listRuns);
}

export async function POST(req: Request) {
  const body = bodySchema.parse(await req.json().catch(() => ({})));
  return handle(req, async (actor) => {
    const run = await startAudit(actor, body.briefingId);
    return { id: run.id, status: run.status, currentNode: run.currentNode };
  });
}
