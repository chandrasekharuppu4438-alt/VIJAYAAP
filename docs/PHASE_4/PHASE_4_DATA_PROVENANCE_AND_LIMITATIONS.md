# VIJAYAAP — Phase 4 Data Provenance & Limitations (Workstream M)

**Branch:** `phase-3/gis-intelligence`

## 1. Provenance Classification Enforcement
Across Workstreams B–M, all indicators, GIS layers, ML models, and BI exports enforce explicit provenance separation:
- `OFFICIAL_VERIFIED` — Verified against documented official references.
- `OFFICIAL_UNVERIFIED` — Government-published figures pending independent cross-validation.
- `ESTIMATED` — Derived or modeled estimates (e.g., straight-line Haversine proximity, scenario outputs).
- `ILLUSTRATIVE` — Synthetic or back-casted data used strictly for UI/analytical demonstration.
- `MISSING` — Absent official data; never silently replaced with `0` or fabricated district disaggregations.

## 2. Explicit Unresolved Data & GIS Limitations
1. **Administrative Geography (680 vs 679 Mandals):** The platform tracks 26 districts and preserves the 679 official mandal benchmark while explicitly disclosing the 680-vs-679 discrepancy; individual mandal polygon geometries remain `MISSING`.
2. **District Boundaries:** Displayed map polygons are `ILLUSTRATIVE` spatial approximations, **not** legally authoritative Survey of India (SOI) or APSAC district boundaries.
3. **Livestock Census (13 vs 26 Districts):** 2019 livestock census figures (`HISTORICAL_LIVESTOCK_13`) exist only at the 13 predecessor-district level and state totals. 26-district livestock disaggregation is explicitly marked `MISSING`.
4. **Infrastructure & Network Distances:** Port, airport, and hub distances use straight-line Haversine proximity (`geographic proximity`) because authoritative road/rail network topology graphs are not yet ingested.
5. **ML Sample Size & Forecasting:** Cross-sectional district models operate on `n = 26` districts; 2019–2024 historical series are explicitly labeled as back-casted/illustrative where official annual district series are incomplete.
6. **2047 Digital Twin & Investment:** Scenario projections and illustrative investment opportunities are assumption-driven decision-support models, not guaranteed forecasts or confirmed government commitments.
