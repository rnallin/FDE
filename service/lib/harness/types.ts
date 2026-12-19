import type { Db } from "@/lib/db/client";
import type { Actor, Permission } from "@/lib/governance/rbac";
import type { ModelPort } from "@/lib/agent/model";
import type { Connector, ConnectorSnapshot } from "@/lib/connectors/types";
import type { RoiSummary } from "@/lib/roi/metrics";
import type { ByScenario } from "@/lib/roi/scenarios";

export type NodeId =
  | "discover"
  | "map"
  | "diagnose"
  | "prioritize"
  | "approve_plan"
  | "design"
  | "eval"
  | "approve_deploy"
  | "deploy"
  | "observe"
  | "improve"
  | "done";

export interface RunState {
  briefingId: string;
  runId?: string;
  snapshot?: ConnectorSnapshot;
  discovery?: {
    summary: string;
    keySystems: string[];
    suspectedBottlenecks: string[];
  };
  graphStats?: Record<string, ProcessStats>;
  diagnosis?: {
    reportId: string;
    totalBottleneckCostBrl: ByScenario<number>;
    topProcessKeys: string[];
  };
  opportunityIds?: string[];
  selectedOpportunityId?: string;
  evalSetId?: string;
  evalResultId?: string;
  evalPassRate?: number;
  agentId?: string;
  roi?: RoiSummary;
  recommendations?: string[];
  learnings?: string[];
  stepSummaries?: Record<string, string>;
  approvals?: Record<string, string>;
  pausedNode?: NodeId;
  pendingApprovalId?: string;
  resumeTo?: NodeId;
  log: string[];
}

export interface ProcessStats {
  totalSteps: number;
  loopEdges: number;
  loopTargets: number;
  automatableSteps: number;
  humanSteps: number;
  deleteCandidates: number;
  straightThroughRate: number;
  totalMinutes: number;
  minutesByBucket: Record<string, number>;
  stepsByBucket: Record<string, number>;
}

export type Transition =
  | { next: NodeId; state: RunState }
  | { pause: true; approvalId: string; resumeTo: NodeId; state: RunState }
  | { fail: string; state: RunState };

export interface HarnessContext {
  db: Db;
  actor: Actor;
  model: ModelPort;
  connectors: Connector[];
  now: () => Date;
  maxSteps: number;
}

export interface GraphNode {
  id: NodeId;
  requires?: Permission;
  run(state: RunState, ctx: HarnessContext): Promise<Transition>;
}
