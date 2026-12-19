import { serve } from "inngest/next";
import type { NextRequest } from "next/server";
import { functions, inngest, inngestEnabled } from "@/lib/monitoring/inngest";

export const maxDuration = 300;

const handlers = serve({ client: inngest, functions });

// Without a signing key the endpoint does not exist: it must never run unsigned.
const guard =
  (handler: (req: NextRequest, ctx: unknown) => Promise<Response>) =>
  async (req: NextRequest, ctx: unknown) =>
    inngestEnabled() ? handler(req, ctx) : new Response(null, { status: 404 });

export const GET = guard(handlers.GET);
export const POST = guard(handlers.POST);
export const PUT = guard(handlers.PUT);
