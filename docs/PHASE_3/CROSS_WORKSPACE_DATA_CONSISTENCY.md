# Cross-Workspace Data Consistency & Selection Synchronization

- **Single Source of Truth:** District selection (`selectedDistrictId`) is managed in `src/App.tsx` and validated via `SpatialIntelligenceService.resolveDistrictId(...)` so stale or invalid district IDs fall back deterministically without runtime errors.
- **No Conflicting Indicator Copies:** All spatial contexts read directly from `ComputedDistrictAnalytics` (`computeAllDistrictAnalytics`), `GisQualityEngine`, and `AccessibilityEngine`.
- **Non-Invasive UI Strip:** `SpatialContextStrip` (`src/components/gis/SpatialContextStrip.tsx`) surfaces live LISA/Gi*, straight-line proximity, and provenance/simulation disclaimers in `ExecutiveDashboard.tsx` and `DistrictComparisonModule.tsx` without altering existing charts or workflows.
