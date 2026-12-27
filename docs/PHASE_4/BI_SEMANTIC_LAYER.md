# Phase 4 — Workstream I: BI Semantic Layer

- **Unified Semantic Queries (`src/data/unified/biAnalyticsEngine.ts`):** Consumes `UnifiedDataService` and `CANONICAL_INDICATOR_REGISTRY` directly (no parallel data layer).
- **Aggregation Governance (`aggregateObservationsSafely`):** Enforces `permittedAggregations` (`sum`, `simple_mean`, `weighted_mean`, `none_non_additive`) and refuses to sum non-additive indicators or 13-district livestock into 26 districts.
- **Power BI Star Schema (`src/bi/semanticExport.ts`):** Preserved (`dim_district`, `fact_district_economy`, `fact_livestock_13`, `bridge_crosswalk`, `dim_policy`).
