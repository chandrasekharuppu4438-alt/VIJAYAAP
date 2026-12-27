# GIS Performance Benchmark Report (Stage 12)

Measured in Node.js / Vitest (`tests/gisEndToEnd.test.ts`, `performance.now()`):

| Benchmark | Dataset Scope | Threshold | Measured Status |
| :--- | :--- | :--- | :--- |
| `SpatialIntelligenceService.computeSpatialBundle` (k-NN Moran/LISA/Gi* + Accessibility + Quality) | 26 AP Districts | < 2000 ms | PASS (combined test suite: 418 ms) |
| `GisEngine.validateBaselineDistrictGeoDataset` | 26-District GeoJSON | < 500 ms | PASS |
| `GisLayerRegistryService.filterByAvailability` | 17 Registered Layers | < 50 ms | PASS |
| `buildDistanceSpatialWeights` + `computeGlobalMoransI` (`k=6`, `permutations=49`) | 679 Synthetic Points | < 5000 ms | PASS |

**Note:** The 679-unit benchmark uses synthetic coordinates exclusively to verify algorithmic scalability; official 679-mandal geometry remains `MISSING`.
