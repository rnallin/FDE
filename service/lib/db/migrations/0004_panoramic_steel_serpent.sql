CREATE TABLE "benchmarks" (
	"id" text PRIMARY KEY NOT NULL,
	"vertical" text NOT NULL,
	"indicator_id" text NOT NULL,
	"sector" text DEFAULT 'all' NOT NULL,
	"size_band" text DEFAULT 'all' NOT NULL,
	"year" integer NOT NULL,
	"p25" numeric,
	"p50" numeric,
	"p75" numeric,
	"n" integer,
	"unit" text,
	"report_id" text NOT NULL,
	"sources" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reports" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"run_id" text,
	"kind" text NOT NULL,
	"version" integer NOT NULL,
	"title" text NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transcripts" (
	"id" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"rep" text NOT NULL,
	"title" text,
	"format" text NOT NULL,
	"content" text NOT NULL,
	"metrics" jsonb,
	"scores" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reports" ADD CONSTRAINT "reports_run_id_runs_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."runs"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_org_id_organization_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "benchmarks_key" ON "benchmarks" USING btree ("vertical","indicator_id","sector","size_band","year");