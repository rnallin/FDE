import { handle } from "@/lib/api";
import { getGraph } from "@/lib/services/runs";

export async function GET(req: Request) {
  return handle(req, getGraph);
}
