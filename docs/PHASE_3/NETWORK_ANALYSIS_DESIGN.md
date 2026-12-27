# Spatial Network Analysis Design — Phase 3 Stage 6

**Modules:** `src/gis/networkGraph.ts`, `src/gis/networkMetrics.ts`

## Graph Validation (`validateNetworkGraph`)
- Rejects duplicate node IDs, duplicate edge IDs, invalid WGS84 coordinates, self-loops, non-positive edge lengths, and missing endpoint nodes.
- Identifies isolated nodes (`isolatedNodeIds`) and disconnected components via BFS (`connectedComponents`).

## Shortest-Path Engine (`SpatialNetworkGraph.shortestPath`)
- Uses a binary min-heap Dijkstra implementation ($O((V + E) \log V)$).
- Supports directed (`directed: true`) and undirected edges, plus `distance` and `travel-time` cost modes.
- Returns `reachable: false` explicitly for disconnected destinations or missing travel-time weights.
