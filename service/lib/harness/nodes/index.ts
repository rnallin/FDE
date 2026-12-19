import { discover } from "./discover";
import { map } from "./map";
import { diagnose } from "./diagnose";
import { prioritize } from "./prioritize";
import { approvePlan, approveDeploy } from "./gates";
import {
  design,
  evalNode,
  deploy,
  observe,
  improve,
} from "./delivery";
import type { GraphNode, NodeId } from "../types";

export const NODE_GRAPH: Partial<Record<NodeId, GraphNode>> = {
  discover,
  map,
  diagnose,
  prioritize,
  approve_plan: approvePlan,
  design,
  eval: evalNode,
  approve_deploy: approveDeploy,
  deploy,
  observe,
  improve,
};

export const START_NODE: NodeId = "discover";
