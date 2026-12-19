import { z } from "zod";
import { handle, readJson } from "@/lib/api";
import { askFde } from "@/lib/services/runs";

const bodySchema = z.object({ question: z.string().min(1).max(2000) });

export async function POST(req: Request) {
  return handle(req, async (actor) => {
    const { question } = bodySchema.parse(await readJson(req));
    return askFde(actor, question);
  });
}
