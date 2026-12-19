ALTER TABLE "api_keys" ADD COLUMN "scopes" jsonb DEFAULT '["read","run:audit","score:calls"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "api_keys" ADD COLUMN "expires_at" timestamp;