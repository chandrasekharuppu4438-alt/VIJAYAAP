# Centralized GIS Layer Registry — Phase 3 Stage 4

**Files:** `src/gis/gisLayers.ts`, `src/gis/gisLayerService.ts`

## Registry Inventory (17 Layers)
- **Available Geometry (`10` layers):** `layer-admin-districts-26` (`ILLUSTRATIVE`), `layer-district-centroids-26` (`ILLUSTRATIVE`), `layer-agriculture-gva` (`ILLUSTRATIVE`), `layer-population-26` (`ESTIMATED`), `layer-ports-ap` (`ESTIMATED`), `layer-airports-ap` (`ESTIMATED`), `layer-sezs-ap` (`ESTIMATED`), `layer-economic-indicators` (`ILLUSTRATIVE`), `layer-infra-accessibility` (`ESTIMATED`), `layer-risk-vulnerability` (`ILLUSTRATIVE`).
- **Pending Validation (`1` layer):** `layer-livestock-13` (`ILLUSTRATIVE`, 13 original districts without boundary polygons).
- **Missing Geometry (`6` layers):** `layer-admin-mandals-679`, `layer-roads-osm`, `layer-railways-osm`, `layer-industrial-areas`, `layer-market-yards`, `layer-water-resources` (`MISSING`, `geometryAvailable: false`).

## Trust Rules
- `OFFICIAL_VERIFIED`: **0** layers.
- Missing layers are never displayed as active map overlays (`validateLayerCompatibility()` returns `compatible: false`).
