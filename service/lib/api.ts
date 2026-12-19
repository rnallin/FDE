import { getApiActor } from "./session";
import { assertScope, type Actor, type ApiScope } from "./governance/rbac";
import { publicError } from "./errors";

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

/** Body as JSON; an empty or broken one becomes {} and fails validation (400). */
export async function readJson(req: Request): Promise<unknown> {
  return req.json().catch(() => ({}));
}

export function mapError(e: unknown): Response {
  const { status, message } = publicError(e);
  return err(status, message);
}

export async function handle(
  req: Request,
  fn: (actor: Actor) => Promise<unknown>,
  scope: ApiScope = "read",
): Promise<Response> {
  const actor = await apiActor(req);
  if (actor instanceof Response) return actor;
  try {
    assertScope(actor, scope);
    return json(await fn(actor));
  } catch (e) {
    return mapError(e);
  }
}
