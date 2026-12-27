import { SpatialNetworkGraph } from './networkGraph';

export interface NetworkSummaryMetrics {
  nodeCount: number;
  edgeCount: number;
  totalNetworkLengthKm: number;
  averageDegree: number;
  connectedComponentCount: number;
  isolatedNodeCount: number;
  travelTimeCoveragePct: number;
}

export function computeNetworkSummaryMetrics(graph: SpatialNetworkGraph): NetworkSummaryMetrics {
  const nodes = graph.getNodes();
  const edges = graph.getEdges();
  const totalNetworkLengthKm = Number(
    edges.reduce((sum, e) => sum + e.lengthKm, 0).toFixed(3)
  );
  const averageDegree =
    nodes.length > 0 ? Number(((2 * edges.length) / nodes.length).toFixed(3)) : 0;
  const timedEdges = edges.filter((e) => e.travelTimeMinutes !== undefined).length;
  const travelTimeCoveragePct =
    edges.length > 0 ? Number(((timedEdges / edges.length) * 100).toFixed(2)) : 0;

  return {
    nodeCount: nodes.length,
    edgeCount: edges.length,
    totalNetworkLengthKm,
    averageDegree,
    connectedComponentCount: graph.validation.connectedComponents.length,
    isolatedNodeCount: graph.validation.isolatedNodeIds.length,
    travelTimeCoveragePct,
  };
}
