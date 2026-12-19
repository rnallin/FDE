import { safeEqual } from "@/lib/governance/crypto";
import { tick } from "@/lib/monitoring/jobs";

export const maxDuration = 300;

/** Daily safety net (vercel.json). With Inngest configured, it runs hourly there. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqual(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return Response.json(await tick());
}
