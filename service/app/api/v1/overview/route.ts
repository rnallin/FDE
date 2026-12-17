import { handle } from "@/lib/api";
import { overview } from "@/lib/services/runs";

export async function GET(req: Request) {
  return handle(req, overview);
}
