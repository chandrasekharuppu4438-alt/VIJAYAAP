import { isValidLngLat } from './coordinateUtils';
import type {
  NetworkEdge,
  NetworkGraphValidation,
  NetworkNode,
  ShortestPathResult,
} from './accessibilityTypes';

interface AdjEntry {
  to: string;
  edge: NetworkEdge;
}

class MinHeap<T> {
  private readonly items: Array<{ priority: number; value: T }> = [];

  public get size(): number {
    return this.items.length;
  }

  public push(priority: number, value: T): void {
    this.items.push({ priority, value });
    let idx = this.items.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[parent].priority <= this.items[idx].priority) break;
      [this.items[parent], this.items[idx]] = [this.items[idx], this.items[parent]];
      idx = parent;
    }
  }

  public pop(): { priority: number; value: T } | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let idx = 0;
      const len = this.items.length;
      while (true) {
        const left = 2 * idx + 1;
        const right = 2 * idx + 2;
        let smallest = idx;
        if (left < len && this.items[left].priority < this.items[smallest].priority) {
          smallest = left;
        }
        if (right < len && this.items[right].priority < this.items[smallest].priority) {
          smallest = right;
        }
        if (smallest === idx) break;
        [this.items[idx], this.items[smallest]] = [this.items[smallest], this.items[idx]];
        idx = smallest;
      }
    }
    return top;
  }
}

export function validateNetworkGraph(
  nodes: NetworkNode[],
  edges: NetworkEdge[]
): NetworkGraphValidation {
  const errors: string[] = [];
  const duplicateNodeIds: string[] = [];
  const invalidCoordinateNodeIds: string[] = [];
  const duplicateEdgeIds: string[] = [];
  const invalidEdgeIds: string[] = [];

  const nodeMap = new Map<string, NetworkNode>();
  for (const n of nodes) {
    if (!n.id || typeof n.id !== 'string') {
      errors.push('Network node id must be a non-empty string.');
      continue;
    }
    if (nodeMap.has(n.id)) {
      duplicateNodeIds.push(n.id);
      errors.push(`Duplicate network node id: "${n.id}".`);
    } else {
      nodeMap.set(n.id, n);
    }
    if (!isValidLngLat(n.lng, n.lat)) {
      invalidCoordinateNodeIds.push(n.id);
      errors.push(`Invalid coordinates for network node "${n.id}": [${n.lng}, ${n.lat}].`);
    }
  }

  const edgeIdSet = new Set<string>();
  const undirectedAdj = new Map<string, Set<string>>();
  for (const id of nodeMap.keys()) {
    undirectedAdj.set(id, new Set());
  }

  let hasCompleteTravelTimes = edges.length > 0;
  for (const e of edges) {
    if (edgeIdSet.has(e.id)) {
      duplicateEdgeIds.push(e.id);
      errors.push(`Duplicate network edge id: "${e.id}".`);
    } else {
      edgeIdSet.add(e.id);
    }

    const validEndpoints = nodeMap.has(e.sourceId) && nodeMap.has(e.targetId);
    const validLength = Number.isFinite(e.lengthKm) && e.lengthKm > 0;
    const validTime =
      e.travelTimeMinutes === undefined ||
      (Number.isFinite(e.travelTimeMinutes) && e.travelTimeMinutes > 0);
    if (e.travelTimeMinutes === undefined) {
      hasCompleteTravelTimes = false;
    }

    if (!validEndpoints || !validLength || !validTime || e.sourceId === e.targetId) {
      invalidEdgeIds.push(e.id);
      errors.push(`Invalid edge "${e.id}" (${e.sourceId} -> ${e.targetId}, len=${e.lengthKm}).`);
      continue;
    }

    undirectedAdj.get(e.sourceId)!.add(e.targetId);
    undirectedAdj.get(e.targetId)!.add(e.sourceId);
  }

  const isolatedNodeIds: string[] = [];
  for (const [id, neighbors] of undirectedAdj.entries()) {
    if (neighbors.size === 0) isolatedNodeIds.push(id);
  }

  const visited = new Set<string>();
  const connectedComponents: string[][] = [];
  for (const id of nodeMap.keys()) {
    if (visited.has(id)) continue;
    const comp: string[] = [];
    const queue = [id];
    visited.add(id);
    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(curr);
      for (const nb of undirectedAdj.get(curr) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
    connectedComponents.push(comp);
  }

  return {
    valid: errors.length === 0,
    nodeCount: nodeMap.size,
    edgeCount: edges.length,
    duplicateNodeIds,
    duplicateEdgeIds,
    invalidCoordinateNodeIds,
    invalidEdgeIds,
    isolatedNodeIds,
    connectedComponents,
    isConnected: connectedComponents.length <= 1,
    hasCompleteTravelTimes,
    errors,
  };
}

export class SpatialNetworkGraph {
  private readonly nodes = new Map<string, NetworkNode>();
  private readonly edges: NetworkEdge[];
  private readonly adj = new Map<string, AdjEntry[]>();
  public readonly validation: NetworkGraphValidation;

  constructor(nodes: NetworkNode[], edges: NetworkEdge[]) {
    this.validation = validateNetworkGraph(nodes, edges);
    if (!this.validation.valid) {
      throw new Error(`Invalid spatial network graph: ${this.validation.errors[0]}`);
    }
    for (const n of nodes) {
      this.nodes.set(n.id, n);
      this.adj.set(n.id, []);
    }
    this.edges = [...edges];
    for (const e of edges) {
      this.adj.get(e.sourceId)!.push({ to: e.targetId, edge: e });
      if (!e.directed) {
        this.adj.get(e.targetId)!.push({ to: e.sourceId, edge: e });
      }
    }
  }

  public getNodes(): NetworkNode[] {
    return Array.from(this.nodes.values());
  }

  public getEdges(): NetworkEdge[] {
    return [...this.edges];
  }

  public shortestPath(
    sourceId: string,
    targetId: string,
    costMode: 'distance' | 'travel-time' = 'distance'
  ): ShortestPathResult {
    const methodLabel =
      costMode === 'travel-time'
        ? 'Validated network travel-time shortest path (Dijkstra)'
        : 'Validated network distance shortest path (Dijkstra)';

    if (!this.nodes.has(sourceId) || !this.nodes.has(targetId)) {
      return {
        reachable: false,
        sourceId,
        targetId,
        costMode,
        totalDistanceKm: null,
        totalTravelTimeMinutes: null,
        pathNodeIds: [],
        pathEdgeIds: [],
        methodLabel,
        reason: 'Source or target node does not exist in network graph.',
      };
    }

    if (costMode === 'travel-time' && !this.validation.hasCompleteTravelTimes) {
      return {
        reachable: false,
        sourceId,
        targetId,
        costMode,
        totalDistanceKm: null,
        totalTravelTimeMinutes: null,
        pathNodeIds: [],
        pathEdgeIds: [],
        methodLabel,
        reason: 'Travel time cannot be calculated because validated edge travel-time data is missing.',
      };
    }

    if (sourceId === targetId) {
      return {
        reachable: true,
        sourceId,
        targetId,
        costMode,
        totalDistanceKm: 0,
        totalTravelTimeMinutes: costMode === 'travel-time' ? 0 : null,
        pathNodeIds: [sourceId],
        pathEdgeIds: [],
        methodLabel,
      };
    }

    const dist = new Map<string, number>();
    const prevNode = new Map<string, string>();
    const prevEdge = new Map<string, NetworkEdge>();
    const heap = new MinHeap<string>();

    dist.set(sourceId, 0);
    heap.push(0, sourceId);

    while (heap.size > 0) {
      const top = heap.pop()!;
      const u = top.value;
      if (top.priority > (dist.get(u) ?? Infinity)) continue;
      if (u === targetId) break;

      for (const { to, edge } of this.adj.get(u) ?? []) {
        const w =
          costMode === 'travel-time' ? (edge.travelTimeMinutes as number) : edge.lengthKm;
        const alt = top.priority + w;
        if (alt < (dist.get(to) ?? Infinity)) {
          dist.set(to, alt);
          prevNode.set(to, u);
          prevEdge.set(to, edge);
          heap.push(alt, to);
        }
      }
    }

    if (!dist.has(targetId)) {
      return {
        reachable: false,
        sourceId,
        targetId,
        costMode,
        totalDistanceKm: null,
        totalTravelTimeMinutes: null,
        pathNodeIds: [],
        pathEdgeIds: [],
        methodLabel,
        reason: 'Destination is unreachable from source in the supplied network graph.',
      };
    }

    const pathNodeIds: string[] = [];
    const pathEdgeIds: string[] = [];
    let curr: string | undefined = targetId;
    let totalDistanceKm = 0;
    let totalTravelTimeMinutes = 0;

    while (curr !== undefined) {
      pathNodeIds.unshift(curr);
      const edge = prevEdge.get(curr);
      if (edge) {
        pathEdgeIds.unshift(edge.id);
        totalDistanceKm += edge.lengthKm;
        if (edge.travelTimeMinutes !== undefined) {
          totalTravelTimeMinutes += edge.travelTimeMinutes;
        }
      }
      curr = prevNode.get(curr);
    }

    return {
      reachable: true,
      sourceId,
      targetId,
      costMode,
      totalDistanceKm: Number(totalDistanceKm.toFixed(4)),
      totalTravelTimeMinutes: this.validation.hasCompleteTravelTimes
        ? Number(totalTravelTimeMinutes.toFixed(2))
        : null,
      pathNodeIds,
      pathEdgeIds,
      methodLabel,
    };
  }
}
