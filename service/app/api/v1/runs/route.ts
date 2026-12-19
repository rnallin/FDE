import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { startAudit, listRuns } from "@/lib/services/runs";

export const maxDuration = 300;

const bodySchema = z.object({ briefingId: z.string().optional() });

export async function GET(req: Request) {
  return handle(req, listRuns);
}

export async function POST(req: Request) {
  return handle(req, async (actor) => {
    const body = bodySchema.parse(await readJson(req));
    const run = await startAudit(actor, body.briefingId);
    return { id: run.id, status: run.status, currentNode: run.currentNode };
  }, "run:audit");
}
