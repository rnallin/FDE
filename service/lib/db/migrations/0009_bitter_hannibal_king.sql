ALTER TABLE "alerts" ADD COLUMN "claimed_at" timestamp;--> statement-breakpoint
ALTER TABLE "usage_events" ADD COLUMN "items_received" integer;