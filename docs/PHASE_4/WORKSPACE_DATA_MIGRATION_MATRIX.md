# Workspace Data Migration Matrix (12 Workspaces)

Tracked in `WORKSPACE_DATA_MIGRATION_MATRIX` ([`src/data/unified/unifiedDataService.ts`](../../src/data/unified/unifiedDataService.ts)):

| # | Workspace | Status | Primary Gaps / Next Migration Action |
| :---: | :--- | :--- | :--- |
| 1 | Executive Power BI | `partially_migrated` | Remove local `computeDataQualityScorecard()` call |
| 2 | District Comparator | `partially_migrated` | Replace local `findNearestHub` with `SpatialIntelligenceService` |
| 3 | GIS & Spatial Map | `migrated` | Pending external SoI/APSAC polygons |
| 4 | Livestock & Crosswalk | `partially_migrated` | Route 13-district queries via `UnifiedDataService` |
| 5 | 2047 Digital Twin | `mapped_pending_migration` | Wrap `AP_DISTRICTS` baseline with `UnifiedDataService` |
| 6 | Investment & Monte Carlo | `mapped_pending_migration` | Route district metadata via `UnifiedDataService` |
| 7 | Capital Optimizer | `mapped_pending_migration` | Use canonical district IDs & provenance |
| 8 | Shock Stress Lab | `mapped_pending_migration` | Attach canonical risk provenance |
| 9 | ML Lab, SHAP & Risk | `mapped_pending_migration` | Expose dataset version & `N=26` metadata |
| 10 | Policy & AI Research | `mapped_pending_migration` | Inject canonical provenance into RAG context |
| 11 | Policy ROI & Corridors | `mapped_pending_migration` | Use canonical district IDs & corridor metadata |
| 12 | BI, Exports & Batch | `partially_migrated` | Align semantic export provenance with `serializeApiResponse` |
