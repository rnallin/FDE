import { createLead } from "@/lib/services/leads";

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    req.headers.get("x-real-ip") ??
    "unknown";
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid body" }, { status: 400 });
  }
  const res = await createLead(body, ip);
  if (!res.ok) {
    return Response.json(
      { error: res.error },
      { status: res.error === "rate_limited" ? 429 : 400 },
    );
  }
  return Response.json({ ok: true }, { status: 201 });
}
