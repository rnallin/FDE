import { z } from "zod";
import { handle } from "@/lib/api";
import { askFde } from "@/lib/services/runs";

const bodySchema = z.object({ question: z.string().min(1) });

export async function POST(req: Request) {
  const body = bodySchema.parse(await req.json());
  return handle(req, (actor) => askFde(actor, body.question));
}
