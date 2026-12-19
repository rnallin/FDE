import { sql } from "drizzle-orm";
import {
  pgTable,
  text,
  boolean,
  timestamp,
  jsonb,
  integer,
  numeric,
  date,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ---- Better Auth ----

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  expiresAt: timestamp("expires_at").notNull(),
  token: text("token").notNull().unique(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  activeOrganizationId: text("active_organization_id"),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  providerId: text("provider_id").notNull(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at"),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at"),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const organization = pgTable("organization", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  logo: text("logo"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  metadata: text("metadata"),
});

export const member = pgTable("member", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  role: text("role").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const invitation = pgTable("invitation", {
  id: text("id").primaryKey(),
  organizationId: text("organization_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  role: text("role"),
  status: text("status").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  inviterId: text("inviter_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---- Forward ----

const id = () => text("id").primaryKey().$defaultFn(() => crypto.randomUUID());
const orgId = () =>
  text("org_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at").notNull().defaultNow();

export const apiKeys = pgTable("api_keys", {
  id: id(),
  orgId: orgId(),
  name: text("name").notNull(),
  keyHash: text("key_hash").notNull(),
  prefix: text("prefix").notNull(),
  role: text("role").notNull().default("operator"),
  // keys created before scopes existed keep full access; new keys default to read
  scopes: jsonb("scopes")
    .$type<Array<"read" | "run:audit" | "score:calls">>()
    .notNull()
    .default(["read", "run:audit", "score:calls"]),
  expiresAt: timestamp("expires_at"),
  createdBy: text("created_by").notNull(),
  lastUsedAt: timestamp("last_used_at"),
  revokedAt: timestamp("revoked_at"),
  createdAt: createdAt(),
});

export const connectors = pgTable("connectors", {
  id: id(),
  orgId: orgId(),
  type: text("type", {
    enum: ["demo", "csv", "postgres", "openapi", "mcp"],
  }).notNull(),
  name: text("name").notNull(),
  configEncrypted: text("config_encrypted").notNull(),
  mode: text("mode", { enum: ["read", "write"] })
    .notNull()
    .default("read"),
  status: text("status").notNull().default("active"),
  createdAt: createdAt(),
});

export const briefings = pgTable("briefings", {
  id: id(),
  orgId: orgId(),
  companyName: text("company_name").notNull(),
  industry: text("industry"),
  headcount: integer("headcount"),
  pains: text("pains"),
  goals: text("goals"),
  answers: jsonb("answers"),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

export const runs = pgTable("runs", {
  id: id(),
  orgId: orgId(),
  briefingId: text("briefing_id").references(() => briefings.id),
  status: text("status", {
    enum: ["running", "awaiting_approval", "done", "failed"],
  })
    .notNull()
    .default("running"),
  currentNode: text("current_node"),
  state: jsonb("state").notNull().default({}),
  createdBy: text("created_by"),
  createdAt: createdAt(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const runSteps = pgTable("run_steps", {
  id: id(),
  runId: text("run_id")
    .notNull()
    .references(() => runs.id, { onDelete: "cascade" }),
  orgId: orgId(),
  node: text("node").notNull(),
  input: jsonb("input"),
  output: jsonb("output"),
  status: text("status").notNull(),
  error: text("error"),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
});

export const graphNodes = pgTable(
  "graph_nodes",
  {
    id: id(),
    orgId: orgId(),
    runId: text("run_id"),
    kind: text("kind", {
      enum: [
        "system",
        "process",
        "step",
        "role",
        "data_asset",
        "permission",
        "opportunity",
        "agent",
      ],
    }).notNull(),
    key: text("key").notNull(),
    label: text("label").notNull(),
    props: jsonb("props"),
  },
  (t) => [uniqueIndex("graph_nodes_org_kind_key").on(t.orgId, t.kind, t.key)],
);

export const graphEdges = pgTable("graph_edges", {
  id: id(),
  orgId: orgId(),
  fromId: text("from_id")
    .notNull()
    .references(() => graphNodes.id, { onDelete: "cascade" }),
  toId: text("to_id")
    .notNull()
    .references(() => graphNodes.id, { onDelete: "cascade" }),
  kind: text("kind", {
    enum: [
      "step_of",
      "next",
      "loops_back_to",
      "runs_on",
      "owned_by",
      "reads",
      "writes",
      "can_access",
      "automates",
    ],
  }).notNull(),
  props: jsonb("props"),
});

export const opportunities = pgTable("opportunities", {
  id: id(),
  orgId: orgId(),
  runId: text("run_id").references(() => runs.id),
  title: text("title").notNull(),
  description: text("description"),
  processKey: text("process_key"),
  bucket: text("bucket", {
    enum: ["delete", "plain_code", "agent", "human"],
  }),
  monthlyHoursSaved: numeric("monthly_hours_saved"),
  monthlyValueBrl: numeric("monthly_value_brl"),
  effort: text("effort", { enum: ["S", "M", "L"] }),
  risk: text("risk", { enum: ["low", "medium", "high"] }),
  status: text("status", {
    enum: ["proposed", "approved", "in_eval", "deployed", "rejected"],
  })
    .notNull()
    .default("proposed"),
  automationKey: text("automation_key"),
  createdAt: createdAt(),
});

export const approvals = pgTable("approvals", {
  id: id(),
  orgId: orgId(),
  runId: text("run_id"),
  subjectType: text("subject_type", { enum: ["plan", "action"] }).notNull(),
  subjectId: text("subject_id").notNull(),
  summary: text("summary").notNull(),
  payload: jsonb("payload"),
  status: text("status", {
    enum: ["pending", "approved", "rejected", "expired"],
  })
    .notNull()
    .default("pending"),
  requestedBy: text("requested_by"),
  requestedAt: timestamp("requested_at").notNull().defaultNow(),
  decidedBy: text("decided_by"),
  decidedAt: timestamp("decided_at"),
  expiresAt: timestamp("expires_at").notNull(),
});

export const evalSets = pgTable("eval_sets", {
  id: id(),
  orgId: orgId(),
  opportunityId: text("opportunity_id").references(() => opportunities.id),
  name: text("name").notNull(),
  createdAt: createdAt(),
});

export const evalCases = pgTable("eval_cases", {
  id: id(),
  evalSetId: text("eval_set_id")
    .notNull()
    .references(() => evalSets.id, { onDelete: "cascade" }),
  orgId: orgId(),
  input: jsonb("input").notNull(),
  expected: jsonb("expected").notNull(),
});

export const evalResults = pgTable("eval_results", {
  id: id(),
  evalSetId: text("eval_set_id")
    .notNull()
    .references(() => evalSets.id, { onDelete: "cascade" }),
  orgId: orgId(),
  runId: text("run_id"),
  k: integer("k").notNull(),
  passRate: numeric("pass_rate").notNull(),
  passAtK: numeric("pass_at_k").notNull(),
  failures: jsonb("failures"),
  createdAt: createdAt(),
});

export const agents = pgTable("agents", {
  id: id(),
  orgId: orgId(),
  opportunityId: text("opportunity_id").references(() => opportunities.id),
  automationKey: text("automation_key").notNull(),
  status: text("status", { enum: ["shadow", "active", "paused"] })
    .notNull()
    .default("shadow"),
  autonomyLevel: integer("autonomy_level").notNull().default(2),
  allowedActions: jsonb("allowed_actions").notNull().default([]),
  createdAt: createdAt(),
});

export const policies = pgTable("policies", {
  id: id(),
  orgId: orgId(),
  name: text("name").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  rule: jsonb("rule").notNull(),
  createdBy: text("created_by"),
  createdAt: createdAt(),
});

export const orgLearnings = pgTable("org_learnings", {
  id: id(),
  orgId: orgId(),
  runId: text("run_id"),
  kind: text("kind", {
    enum: ["eval_failure", "rejection", "expiry", "insight", "policy_block"],
  }).notNull(),
  content: text("content").notNull(),
  createdAt: createdAt(),
});

export const budgets = pgTable(
  "budgets",
  {
    id: id(),
    orgId: orgId(),
    department: text("department").notNull(),
    monthlyLimitUsd: numeric("monthly_limit_usd").notNull(),
    alertPct: integer("alert_pct").notNull().default(80),
  },
  (t) => [uniqueIndex("budgets_org_department").on(t.orgId, t.department)],
);

export const leads = pgTable("leads", {
  id: id(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company").notNull(),
  role: text("role"),
  companySize: text("company_size"),
  department: text("department"),
  mainPain: text("main_pain"),
  systems: text("systems"),
  source: text("source"),
  ipHash: text("ip_hash"),
  createdAt: createdAt(),
});

export const orgSettings = pgTable("org_settings", {
  orgId: text("org_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  modelProvider: text("model_provider", { enum: ["anthropic", "openai"] }),
  modelKeyEncrypted: text("model_key_encrypted"),
  modelReason: text("model_reason"),
  modelClassify: text("model_classify"),
  hourlyCostBrl: numeric("hourly_cost_brl"),
});

export const usageEvents = pgTable("usage_events", {
  id: id(),
  orgId: orgId(),
  runId: text("run_id"),
  department: text("department"),
  kind: text("kind", { enum: ["llm", "automation"] }).notNull(),
  model: text("model"),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  costUsd: numeric("cost_usd"),
  /** Paid with the platform's key, so it counts against the platform ceiling. */
  platformBilled: boolean("platform_billed").notNull().default(false),
  latencyMs: integer("latency_ms"),
  /** Automation events: items closed without a person, out of `itemsReceived`. */
  items: integer("items"),
  itemsReceived: integer("items_received"),
  minutesSaved: numeric("minutes_saved"),
  createdAt: createdAt(),
},
// budget checks sum the month's spend before every paid model call
(t) => [
  index("usage_events_org_created").on(t.orgId, t.createdAt),
  index("usage_events_platform_created").on(t.createdAt).where(sql`${t.platformBilled}`),
]);

export const auditLog = pgTable("audit_log", {
  id: id(),
  orgId: orgId(),
  actorId: text("actor_id"),
  actorType: text("actor_type", {
    enum: ["user", "agent", "api_key", "system"],
  }).notNull(),
  action: text("action").notNull(),
  target: text("target"),
  details: jsonb("details"),
  createdAt: createdAt(),
});

// ---- State of Work (Forward 2.0) ----

// Public market benchmarks imported from research/out/*.json. Market data, not
// tenant data: no org_id. Every row keeps its source (AGENTS.md rule 5/10).
export const benchmarks = pgTable(
  "benchmarks",
  {
    id: id(),
    vertical: text("vertical").notNull(),
    indicatorId: text("indicator_id").notNull(),
    sector: text("sector").notNull().default("all"),
    sizeBand: text("size_band").notNull().default("all"),
    year: integer("year").notNull(),
    p25: numeric("p25"),
    p50: numeric("p50"),
    p75: numeric("p75"),
    n: integer("n"),
    unit: text("unit"),
    // the research report that produced the row, e.g. state_of_work_contabilidade_2026
    reportId: text("report_id").notNull(),
    sources: jsonb("sources").notNull(),
    importedAt: createdAt(),
  },
  (t) => [
    uniqueIndex("benchmarks_key").on(
      t.vertical,
      t.indicatorId,
      t.sector,
      t.sizeBand,
      t.year,
    ),
  ],
);

// The client's State of Work: one version per diagnose run.
export const reports = pgTable(
  "reports",
  {
    id: id(),
    orgId: orgId(),
    runId: text("run_id").references(() => runs.id),
    kind: text("kind", { enum: ["state_of_work", "sales_calls"] }).notNull(),
    version: integer("version").notNull(),
    title: text("title").notNull(),
    // numbers computed in code; narrative drafted by the model
    content: jsonb("content").notNull(),
    createdAt: createdAt(),
  },
  // concurrent runs cannot write the same version
  (t) => [uniqueIndex("reports_version").on(t.orgId, t.kind, t.version)],
);

// Sales-call transcripts for the sales audit pack. Text is customer data:
// PII-redacted before any model call; scored with the decide task.
export const transcripts = pgTable("transcripts", {
  id: id(),
  orgId: orgId(),
  rep: text("rep").notNull(),
  title: text("title"),
  format: text("format", { enum: ["vtt", "txt"] }).notNull(),
  content: text("content").notNull(),
  metrics: jsonb("metrics"),
  scores: jsonb("scores"),
  createdAt: createdAt(),
});

// ---- Background monitoring ----

// One row per org. KPI checks are daily and code-only (no model cost); full
// re-audits call the model, so their cadence is the customer's choice.
export const monitors = pgTable("monitors", {
  orgId: text("org_id")
    .primaryKey()
    .references(() => organization.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").notNull().default(true),
  reauditEvery: text("reaudit_every", {
    enum: ["never", "weekly", "monthly", "quarterly"],
  })
    .notNull()
    .default("never"),
  nextCheckAt: timestamp("next_check_at").notNull().defaultNow(),
  nextReauditAt: timestamp("next_reaudit_at"),
  slackWebhookEncrypted: text("slack_webhook_encrypted"),
  createdBy: text("created_by"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const kpiSnapshots = pgTable(
  "kpi_snapshots",
  {
    id: id(),
    orgId: orgId(),
    kpi: text("kpi").notNull(),
    value: numeric("value").notNull(),
    sampleSize: integer("sample_size").notNull(),
    // the State of Work version the value was compared with
    baseline: numeric("baseline"),
    baselineVersion: integer("baseline_version"),
    status: text("status", {
      enum: ["ok", "better", "worse", "insufficient_data", "no_baseline"],
    }).notNull(),
    capturedOn: date("captured_on").notNull(),
    createdAt: createdAt(),
  },
  // one value per KPI per day: a retried check overwrites instead of duplicating
  (t) => [uniqueIndex("kpi_snapshots_day").on(t.orgId, t.kpi, t.capturedOn)],
);

export const alerts = pgTable(
  "alerts",
  {
    id: id(),
    orgId: orgId(),
    kind: text("kind", {
      enum: ["kpi_drift", "agent_quality", "budget", "run_failed", "monitor_error"],
    }).notNull(),
    severity: text("severity", { enum: ["warning", "critical"] }).notNull(),
    title: text("title").notNull(),
    message: text("message").notNull(),
    // same problem, same key: it alerts once, not every day
    dedupeKey: text("dedupe_key").notNull(),
    status: text("status", { enum: ["open", "acknowledged"] })
      .notNull()
      .default("open"),
    acknowledgedBy: text("acknowledged_by"),
    acknowledgedAt: timestamp("acknowledged_at"),
    /** A sender took it; it counts as free again if the send never finishes. */
    claimedAt: timestamp("claimed_at"),
    notifiedAt: timestamp("notified_at"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("alerts_dedupe").on(t.orgId, t.dedupeKey)],
);
