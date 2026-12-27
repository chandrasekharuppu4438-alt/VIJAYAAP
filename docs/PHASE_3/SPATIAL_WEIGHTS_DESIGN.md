# Spatial Weights Design — Phase 3 Stage 5

**Module:** `src/gis/spatialWeights.ts`

## Supported Weighting Schemes
1. **`knn`:** Geodesic Haversine K-nearest neighbours (asymmetric before symmetrization).
2. **`distance-band`:** Binary symmetric weights within `distanceThresholdKm` (Haversine km).
3. **`inverse-distance`:** $w_{ij} = 1 / \max(1, d_{ij})^p$ within optional cutoff.
4. **`contiguity`:** Shared-vertex Queen contiguity — **strictly rejects** `ILLUSTRATIVE`, `ESTIMATED`, or `MISSING` polygon provenance (`buildContiguitySpatialWeights`).

## Safeguards
- Rejects duplicate or empty spatial unit IDs and out-of-range WGS84 coordinates.
- Detects isolated spatial units (`islands`) and disconnected components via BFS.
- Clearly labels geodesic Haversine distances as straight-line approximations distinct from road-network connectivity.
- Benchmarked for both `N = 26` districts and `N = 679` mandal-scale grids (`< 2s`).
