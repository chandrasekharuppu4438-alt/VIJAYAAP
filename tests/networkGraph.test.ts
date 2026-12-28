import { describe, expect, it } from 'vitest';
import type { NetworkEdge, NetworkNode } from '../src/gis/accessibilityTypes';
import { SpatialNetworkGraph, validateNetworkGraph } from '../src/gis/networkGraph';
import { computeNetworkSummaryMetrics } from '../src/gis/networkMetrics';

const NODES: NetworkNode[] = [
  { id: 'A', lat: 16.5, lng: 80.6, label: 'Vijayawada' },
  { id: 'B', lat: 16.3, lng: 80.4, label: 'Guntur' },
  { id: 'C', lat: 17.0, lng: 81.8, label: 'Rajahmundry' },
  { id: 'D', lat: 17.7, lng: 83.3, label: 'Visakhapatnam' },
  { id: 'ISLAND', lat: 14.5, lng: 78.8, label: 'Disconnected Hub' },
];

const EDGES: NetworkEdge[] = [
  { id: 'e1', sourceId: 'A', targetId: 'B', lengthKm: 35, travelTimeMinutes: 40, roadOrRailClass: 'highway' },
  { id: 'e2', sourceId: 'A', targetId: 'C', lengthKm: 160, travelTimeMinutes: 170, roadOrRailClass: 'highway' },
  { id: 'e3', sourceId: 'C', targetId: 'D', lengthKm: 190, travelTimeMinutes: 200, roadOrRailClass: 'highway' },
  { id: 'e4', sourceId: 'B', targetId: 'C', lengthKm: 185, travelTimeMinutes: 195, roadOrRailClass: 'state-road', directed: true },
];

describe('Phase 3 Stage 6 — Spatial Network Graph Engine', () => {
  it('validates nodes, edges, isolated nodes, and connected components', () => {
    const val = validateNetworkGraph(NODES, EDGES);
    expect(val.valid).toBe(true);
    expect(val.nodeCount).toBe(5);
    expect(val.edgeCount).toBe(4);
    expect(val.isolatedNodeIds).toEqual(['ISLAND']);
    expect(val.connectedComponents).toHaveLength(2);
    expect(val.isConnected).toBe(false);
    expect(val.hasCompleteTravelTimes).toBe(true);
  });

  it('rejects duplicate nodes, duplicate edges, invalid coordinates, and invalid edge weights', () => {
    const dupNode = validateNetworkGraph([...NODES, NODES[0]], EDGES);
    expect(dupNode.valid).toBe(false);
    expect(dupNode.duplicateNodeIds).toContain('A');

    const badCoord = validateNetworkGraph([{ id: 'X', lat: 99, lng: 80 }], []);
    expect(badCoord.valid).toBe(false);
    expect(badCoord.invalidCoordinateNodeIds).toContain('X');

    const dupEdge = validateNetworkGraph(NODES, [...EDGES, EDGES[0]]);
    expect(dupEdge.valid).toBe(false);
    expect(dupEdge.duplicateEdgeIds).toContain('e1');

    const badWeight = validateNetworkGraph(NODES, [
      { id: 'bad-e', sourceId: 'A', targetId: 'B', lengthKm: -5, roadOrRailClass: 'highway' },
    ]);
    expect(badWeight.valid).toBe(false);
    expect(badWeight.invalidEdgeIds).toContain('bad-e');
  });

  it('computes Dijkstra shortest path, path reconstruction, directional edges, and unreachable destinations', () => {
    const graph = new SpatialNetworkGraph(NODES, EDGES);

    const sp = graph.shortestPath('A', 'D', 'distance');
    expect(sp.reachable).toBe(true);
    expect(sp.totalDistanceKm).toBe(350);
    expect(sp.totalTravelTimeMinutes).toBe(370);
    expect(sp.pathNodeIds).toEqual(['A', 'C', 'D']);
    expect(sp.pathEdgeIds).toEqual(['e2', 'e3']);

    // Directional edge B -> C is valid, but C -> B only goes via C -> A -> B (160 + 35 = 195 km)
    const rev = graph.shortestPath('C', 'B', 'distance');
    expect(rev.reachable).toBe(true);
    expect(rev.totalDistanceKm).toBe(195);
    expect(rev.pathNodeIds).toEqual(['C', 'A', 'B']);

    // Unreachable island
    const unreach = graph.shortestPath('A', 'ISLAND', 'distance');
    expect(unreach.reachable).toBe(false);
    expect(unreach.totalDistanceKm).toBeNull();
    expect(unreach.reason).toContain('unreachable');

    const metrics = computeNetworkSummaryMetrics(graph);
    expect(metrics.totalNetworkLengthKm).toBe(570);
    expect(metrics.travelTimeCoveragePct).toBe(100);
  });

  it('refuses to invent travel times when edge travelTimeMinutes are missing', () => {
    const untimedEdges: NetworkEdge[] = [
      { id: 'u1', sourceId: 'A', targetId: 'B', lengthKm: 35, roadOrRailClass: 'highway' },
    ];
    const graph = new SpatialNetworkGraph(NODES, untimedEdges);
    const timeRes = graph.shortestPath('A', 'B', 'travel-time');
    expect(timeRes.reachable).toBe(false);
    expect(timeRes.reason).toContain('missing');
  });
});
