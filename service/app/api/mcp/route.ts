import { getApiActor } from "@/lib/session";
import { handleMcpRequest } from "@/lib/mcp";

export const maxDuration = 300;

export async function POST(req: Request) {
  const actor = await getApiActor(req);
  if (!actor) {
    return Response.json({ error: "missing or invalid API key" }, { status: 401 });
  }
  return handleMcpRequest(req, actor);
}
