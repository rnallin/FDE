import { handle } from "@/lib/api";
import { getRun } from "@/lib/services/runs";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return handle(req, async (actor) => {
    const run = await getRun(actor, id);
    if (!run) throw new Error("run not found");
    return run;
  });
}

