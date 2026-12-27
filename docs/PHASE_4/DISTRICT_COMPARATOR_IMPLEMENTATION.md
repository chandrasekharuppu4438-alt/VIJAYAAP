# Phase 4 — Workstream D: District Comparator Implementation

## 1. Architecture
- **Analytical Engine:** [`src/data/unified/districtComparator.ts`](../../src/data/unified/districtComparator.ts)
- **Workbench UI:** [`src/components/comparator/DistrictComparatorWorkbench.tsx`](../../src/components/comparator/DistrictComparatorWorkbench.tsx)
- **Host Workspace:** [`src/components/DistrictComparisonModule.tsx`](../../src/components/DistrictComparisonModule.tsx) (supports 1 to 5 districts, removed duplicate `findNearestHub` in favor of `SpatialIntelligenceService`)

## 2. District Selection & Comparison Coverage
- **1 to 5 Districts:** Supports single-district profile mode, 2-district head-to-head, and up to 5-district multi-comparison across all 26 districts.
- **Alias & Region Filtering:** Resolves canonical slugs and aliases (`vizag`, `kadapa`, `spsr nellore`, etc.) and groups by `North Andhra`, `Coastal Andhra`, and `Rayalaseema`.
- **Indicators:** Economic (GDDP, PCI, Growth, DEI), Agriculture, Population & WPR, Predecessor-13 Livestock Crosswalk (`HISTORICAL_LIVESTOCK_13`), GIS Accessibility & Quality, and 2047 Digital Twin trajectories.

## 3. Benchmarking & Normalization Methodology
- Supports **Min-Max (0–100)** and **Z-Score (centered at 50)** normalization with configurable indicator weights.
- **Provenance Guard:** When `allowIllustrativeAndEstimated` is unchecked (`official-only`), composite ranking is suppressed (`statisticallyDefensible: false`) because 0 of 26 baseline districts currently hold `OFFICIAL_VERIFIED` observations.
- Missing indicators (26-district livestock, 679 mandals, district fiscal actuals) are excluded from composite scoring and explicitly disclosed.
