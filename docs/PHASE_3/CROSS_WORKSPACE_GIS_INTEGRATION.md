# Cross-Workspace GIS Integration Matrix (Phase 3 — Stage 11)

`WORKSPACE_GIS_INTEGRATION_MATRIX` in [`src/gis/spatialIntelligenceService.ts`](../../src/gis/spatialIntelligenceService.ts) documents the geographic dependencies, district identifier support, provenance, integration points, and missing data dependencies for all 12 workspaces:

1. **Executive Power BI (`executive`):** Statewide hotspot summary, district spatial context strip, GIS quality score.
2. **District Comparator (`compare`):** Head-to-head LISA cluster, straight-line hub proximity, and explicit 26-district livestock gap disclosure.
3. **GIS & Spatial Map (`gis`):** Core Leaflet choropleth, Moran/LISA/Gi*, accessibility, quality, and ingestion dashboard.
4. **Livestock & Crosswalk (`livestock`):** Preserves 13-predecessor-district boundaries; avoids artificial 26-district disaggregation.
5. **2047 Digital Twin (`digital-twin`):** District baseline spatial context with explicit `isProjectionSimulation: true` labeling.
6. **Investment & Monte Carlo (`investment`):** Hub proximity context with explicit correlation-vs-causation disclaimer.
7. **Capital Optimizer (`capital-optimizer`):** Accessibility & spatial cluster context without fabricating road travel times.
8. **Shock Stress Lab (`stress-lab`):** Spatial risk context distinguishing observed inputs from model-generated estimates.
9. **ML Lab, SHAP & Risk (`ml-risk`):** 26-district adjacency graph with explicit `N=26` sample limitation disclosure.
10. **Policy & AI Research (`policy-ai`):** District spatial context and illustrative-vs-official provenance rules.
11. **Policy ROI & Corridors (`policy-roi`):** Corridor & SEZ proximity context.
12. **BI, Exports & Batch (`bi-exports`):** Spatial statistics CSV and GIS quality/provenance summary exports.
