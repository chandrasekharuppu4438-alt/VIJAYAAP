# Shared Spatial Intelligence Service

Implemented in [`src/gis/spatialIntelligenceService.ts`](../../src/gis/spatialIntelligenceService.ts) and [`src/hooks/useSpatialContext.ts`](../../src/hooks/useSpatialContext.ts):

- **`getDistrictSpatialContext(districtId, analytics, bundle?)`:** Returns a unified `DistrictSpatialContext` reusing Stage 5 k-NN spatial weights (`k=4`), Stage 6 straight-line Haversine accessibility, and Stage 9 GIS quality scores.
- **`compareDistrictsSpatially(idA, idB, analytics)`:** Computes deltas across DEI, GDDP, NDDP, PCI, Agriculture, Accessibility, and Risk while keeping `livestockDelta: null`.
- **`getExecutiveSpatialSummary(analytics)`:** Aggregates statewide LISA cluster counts, Gi* hotspot/coldspot counts, mean accessibility, and GIS portfolio quality score.
