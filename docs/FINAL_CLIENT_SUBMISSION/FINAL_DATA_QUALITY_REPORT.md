# Final Data Quality & GIS Report — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Inspected Files:** `src/data/apDistricts.ts`, `src/data/apSupplemental.ts`, `src/data/apGeoJson.ts`

---

## 1. Provenance Classification of Bundled Datasets

| Dataset / Registry ID | Source File | Code Status Label | Actual Classification |
| :--- | :--- | :--- | :--- |
| 26-District Economic Profiles (`DS-001`, `DS-004`, `DS-005`) | `src/data/apDistricts.ts` | `ILLUSTRATIVE_BASELINE` | **Calibrated / Illustrative Baseline** (no raw DES CSV/PDFs, URLs, or SHA-256 hashes in repo) |
| 13-District Livestock Census 2007 vs 2019 (`DS-002`) | `src/data/apSupplemental.ts` | `PENDING_INGESTION` | **Illustrative Baseline** (diverges from official 20th Livestock Census) |
| 13-to-26 District Crosswalk (`DS-003`) | `src/data/apSupplemental.ts` | `PENDING_INGESTION` (`Pending Gazette Verification`) | **Unverified Baseline** (sums to 680 mandals vs 679 official) |
| 26-District GeoJSON Boundaries (`DS-007`) | `src/data/apGeoJson.ts` | `PENDING_INGESTION` | **Synthetic Faceted Polygons** (`buildFacetedRing()` 8-vertex rings; not Survey of India boundaries) |
| 9 Infrastructure Hubs (`DS-008`) | `src/data/apDistricts.ts`, `apGeoJson.ts` | `PENDING_INGESTION` | **Estimated / Uncited Coordinates** |
| 6 AP Policies (`AP_POLICIES`) | `src/data/apSupplemental.ts` | Free-text `sourceReference` | **Summarized Policy Metadata** (no G.O. numbers, dates, or URLs) |

---

## 2. Explicit Data & GIS Discrepancies

1. **25/26 District PCI Reconciliation Issue (`src/data/apDistricts.ts`):** `populationLakhs` totals `497.99` Lakhs (~2011 Census scale) while `gddpCurrentCr` (`1,682,420` Cr) and `perCapitaIncomeRs` are 2024–25 baselines. Only `srikakulam` satisfies `PCI = (nddpCurrentCr * 100) / populationLakhs` (`180,100` vs `180,100`). All other 25 districts diverge by >1% (up to `-20.28%` for `visakhapatnam`).
2. **Uniform Derived Ratios & Synthetic Historical Series:** `nddpCurrentCr / gddpCurrentCr` is flat `0.8999–0.9001`; `gddpConstantCr / gddpCurrentCr` is flat `0.6413–0.6433`; 2019–2024 series are algebraically back-casted via `buildHistory()`.
3. **680 vs 679 Mandal Discrepancy:** Both `AP_DISTRICTS` and `DISTRICT_CROSSWALK` sum to `680` mandals (`+1` above official `679`), and all 13 crosswalk rows are marked `'Pending Gazette Verification'`.
4. **Unverified Livestock Baselines (`HISTORICAL_LIVESTOCK_13`):** Preserves 13 original pre-2022 districts without disaggregation (`15,600,500` in 2007 → `14,072,700` in 2019; density `97.38` → `87.84` head/km²; CAGR `-0.86%`), but 2019 totals (`14.07M`) diverge from official 20th Livestock Census AP totals (~`10.82M`).
5. **Synthetic District Polygon Geometry (`src/data/apGeoJson.ts`):** Built-in GeoJSON polygons are 8-vertex rings generated around centroids via `buildFacetedRing()`, not Survey of India `EPSG:4326` administrative boundaries.
