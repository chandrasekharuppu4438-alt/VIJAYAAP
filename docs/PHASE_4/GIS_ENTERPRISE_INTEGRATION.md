# Phase 4 — Workstream E: Enterprise GIS Integration

## 1. Shared GIS Context (`src/contexts/GisContext.tsx`)
`GisProvider` wraps the workspace router in [`src/App.tsx`](../../src/App.tsx) and provides `useGisContext()` with:
- Canonical `selectedDistrictId` (synced with `App.tsx`)
- `selectedIndicator`, `referencePeriod` (with automatic stale-context reset to `2024-25` when switching to non-historical indicators), `selectedLayerId`, `provenanceFilter`, `geometryCertificationStatus`, `activeSpatialAnalysis`, `datasetVersion`, and `resetSpatialContext()`.

## 2. Honest 12-Workspace GIS Integration Matrix
| # | Workspace | Status | Implemented GIS Functionality |
| :---: | :--- | :--- | :--- |
| 1 | `GIS & Spatial Map` | **Fully Integrated** | Leaflet choropleth, LISA/Gi*, Haversine accessibility, quality dashboard, ingestion & exports |
| 2 | `Executive Power BI` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` + GIS quality & proximity KPIs |
| 3 | `District Comparator` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` + `AccessibilityEngine` hub proximity + Open GIS link |
| 4 | `2047 Digital Twin` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="digital-twin"` simulation disclaimer) |
| 5 | `Investment & Monte Carlo` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="investment"` causation disclaimer) |
| 6 | `Capital Optimizer` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="investment"`) |
| 7 | `Shock Stress Lab` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="risk"` model-estimate note) |
| 8 | `ML Lab, SHAP & Risk` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="risk"`) |
| 9 | `Policy & AI Research` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="executive"`) |
| 10 | `Policy ROI & Corridors` | **Integrated (Spatial Context)** | `useDistrictSpatialContext` + `SpatialContextStrip` (`workspaceFocus="investment"`) |
| 11 | `BI, Exports & Batch` | **Partially Integrated** | Exports GIS/spatial tables & provenance via `semanticExport.ts` |
| 12 | `Livestock & Crosswalk` | **Not Integrated (13-District Scoped)** | Deliberately scoped to 13 pre-2022 districts; 26-district GIS disaggregation prohibited |

## 3. Provenance & Limitations Preserved
- 26-district polygons remain `ILLUSTRATIVE`; 679 mandal polygons and road/rail network graphs remain `MISSING`; `680` vs `679` mandal discrepancy remains visible; contiguity statistics are blocked on illustrative polygons.
