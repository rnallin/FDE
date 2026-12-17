import { handle } from "@/lib/api";
import { roiSummary } from "@/lib/services/runs";

export async function GET(req: Request) {
  return handle(req, roiSummary);
}
