import { getActor } from "@/lib/session";
import { getGraph } from "@/lib/services/runs";
import { GraphView } from "./graph-view";

export default async function GraphPage() {
  const actor = await getActor();
  const { nodes, edges } = await getGraph(actor);
  return (
    <div className="flex h-full flex-col space-y-4">
      <h1 className="text-2xl font-bold">Grafo da operação</h1>
      <div className="min-h-[600px] flex-1">
        <GraphView nodes={nodes} edges={edges} />
      </div>
    </div>
  );
}
