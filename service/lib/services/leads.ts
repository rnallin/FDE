import crypto from "node:crypto";
import { z } from "zod";
import { getDb } from "@/lib/db/client";
import { leads } from "@/lib/db/schema";

export const leadSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email().max(200),
  company: z.string().min(2).max(200),
  role: z.string().max(120).optional(),
  companySize: z.string().max(60).optional(),
  department: z.string().max(120).optional(),
  mainPain: z.string().max(2000).optional(),
  systems: z.string().max(500).optional(),
  website: z.string().max(0).optional(), // honeypot — must stay empty
});
export type LeadInput = z.infer<typeof leadSchema>;

const hits = new Map<string, number[]>();
const LIMIT = 5;
const WINDOW_MS = 60 * 60 * 1000;

export function rateLimitOk(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= LIMIT) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  return true;
}

export async function createLead(raw: unknown, ip: string) {
  if (!rateLimitOk(ip)) {
    return { ok: false as const, error: "rate_limited" };
  }
  const parsed = leadSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false as const, error: "invalid", issues: parsed.error.issues };
  }
  const { website, ...data } = parsed.data;
  if (website) return { ok: false as const, error: "invalid" }; // honeypot tripped
  const { db } = await getDb();
  const ipHash = crypto.createHash("sha256").update(ip).digest("hex");
  await db.insert(leads).values({
    ...data,
    source: "agendar",
    ipHash,
  });
  return { ok: true as const };
}
