import { Inngest, cron, eventType } from "inngest";
import { z } from "zod";
import { JOBS, orgsWithWork, reportJobFailure, runJob, type JobName } from "./jobs";

/**
 * Inngest only schedules and retries; the work lives in jobs.ts. Events and
 * step results hold ids and counts, never customer data.
 */
export const inngest = new Inngest({
  id: "forward",
  // Dev mode turns request signatures off. Never in production, and never when
  // there is a signing key: a staging server may not set NODE_ENV.
  ...(process.env.NODE_ENV === "production" || process.env.INNGEST_SIGNING_KEY
    ? { isDev: false }
    : {}),
});

/** Production needs the signing key; locally, INNGEST_DEV=1 uses the dev server. */
export function inngestEnabled(): boolean {
  if (process.env.INNGEST_SIGNING_KEY) return true;
  return process.env.NODE_ENV !== "production" && Boolean(process.env.INNGEST_DEV);
}

const orgTick = eventType("forward/org.tick", { schema: z.object({ orgId: z.string() }) });

export const monitorTick = inngest.createFunction(
  { id: "monitor-tick", retries: 2, triggers: [cron("TZ=America/Sao_Paulo 0 * * * *")] },
  async ({ step }) => {
    const orgIds = await step.run("list-orgs", async () => {
      try {
        return await orgsWithWork();
      } catch {
        // the original error can quote the connection string
        throw new Error("list-orgs failed");
      }
    });
    if (orgIds.length > 0) {
      await step.sendEvent(
        "fan-out",
        orgIds.map((orgId) => ({ name: orgTick.name, data: { orgId } })),
      );
    }
    return { orgs: orgIds.length };
  },
);

export const monitorOrg = inngest.createFunction(
  {
    id: "monitor-org",
    retries: 2,
    triggers: [orgTick],
    concurrency: [
      { limit: 1, key: "event.data.orgId" }, // never two jobs for the same org
      { limit: 5 }, // free plan ceiling
    ],
  },
  async ({ event, step }) => {
    const { orgId } = event.data;
    const failed: JobName[] = [];
    for (const job of Object.keys(JOBS) as JobName[]) {
      try {
        await step.run(job, () => runJob(job, orgId));
      } catch {
        // retries are exhausted: report it and go on to the next job
        failed.push(job);
        await step.run(`report-${job}`, async () => {
          await reportJobFailure(orgId, job);
          return { reported: true };
        });
      }
    }
    return { failed };
  },
);

export const functions = [monitorTick, monitorOrg];
