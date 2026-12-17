import { z } from "zod";
import { handle } from "@/lib/api";
import { decideApproval } from "@/lib/services/runs";

export const maxDuration = 300;

const bodySchema = z.object({ decision: z.enum(["approve", "reject"]) });

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = bodySchema.parse(await req.json());
  return handle(req, (actor) => decideApproval(actor, id, body.decision));
}
