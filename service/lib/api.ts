import { ZodError } from "zod";
import { getApiActor } from "./session";
import { ForbiddenError } from "./governance/rbac";
import type { Actor } from "./governance/rbac";

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status });
}

export function err(status: number, message: string): Response {
  return Response.json({ error: message }, { status });
}

export async function apiActor(req: Request): Promise<Actor | Response> {
  const actor = await getApiActor(req);
  return actor ?? err(401, "missing or invalid API key");
}

export function mapError(e: unknown): Response {
  if (e instanceof ForbiddenError) return err(403, e.message);
  if (e instanceof ZodError) return err(400, e.message);
  if (e instanceof Error && /not found|não encontrad/.test(e.message)) {
    return err(404, e.message);
  }
  return err(500, e instanceof Error ? e.message : "internal error");
}

export async function handle(
  req: Request,
  fn: (actor: Actor) => Promise<unknown>,
): Promise<Response> {
  const actor = await apiActor(req);
  if (actor instanceof Response) return actor;
  try {
    return json(await fn(actor));
  } catch (e) {
    return mapError(e);
  }
}
