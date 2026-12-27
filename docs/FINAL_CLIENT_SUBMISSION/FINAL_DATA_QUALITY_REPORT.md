# Final Data Quality Report — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Inspected Files:** `src/data/apDistricts.ts`, `src/data/apSupplemental.ts`, `src/data/apGeoJson.ts`

---

## 1. Provenance Classification of Bundled Datasets

| Dataset / Registry ID | Source File | Code Status Label | Actual Classification |
| :--- | :--- | :--- | :--- |
| 26-District Economic Profiles (`DS-001`, `DS-004`, `DS-005`) | `src/data/apDistricts.ts` | `ILLUSTRATIVE_BASELINE` | **Calibrated / Illustrative Baseline** (no raw DES CSV/PDFs in repo) |
| 13-District Livestock Census 2007 vs 2019 (`DS-002`) | `src/data/apSupplemental.ts` | `PENDING_INGESTION` | **Illustrative Baseline** (diverge from official 20th Livestock Census) |
| 13-to-26 District Crosswalk (`DS-003`) | `src/data/apSupplemental.ts` | `PENDING_INGESTION` (`Pending Gazette Verification`) | **Unverified Baseline** (sums to 680 mandals vs 679 official) |
| 26-District GeoJSON Boundaries (`DS-007`) | `src/data/apGeoJson.ts` | `PENDING_INGESTION` | **Synthetic Faceted Polygons** (`buildFacetedRing()` 8-vertex rings) |
| 9 Infrastructure Hubs (`DS-008`) | `src/data/apDistricts.ts`, `apGeoJson.ts` | `PENDING_INGESTION` | **Estimated / Uncited Coordinates** |
| 6 AP Policies (`AP_POLICIES`) | `src/data/apSupplemental.ts` | Free-text `sourceReference` | **Summarized Policy Metadata** (no G.O. numbers, dates, or URLs) |

---

## 2. 26-District Economic Data Verification (`src/data/apDistricts.ts`)

- **Aggregates:**
  - `populationLakhs`: `497.99` Lakhs (~2011 Census scale paired with 2024–25 GDDP)
  - `areaSqKm`: `162,964` km² (vs `162,975` km² official AP area)
  - `mandals`: `680` (vs `679` official AP Revenue Department total)
  - `gddpCurrentCr`: `1,682,420` Cr; `gddpConstantCr`: `1,080,280` Cr; `nddpCurrentCr`: `1,514,175` Cr
- **Derived Ratio Patterns:**
  - `nddpCurrentCr / gddpCurrentCr` is uniformly `0.8999–0.9001` (`0.900`) across all 26 districts.
  - `gddpConstantCr / gddpCurrentCr` is uniformly `0.6413–0.6433` (`~0.642`) across all 26 districts.
  - `nddpConstantCr` is not present in the schema.
- **PCI-to-NDDP Identity Check (`perCapitaIncomeRs` vs `(nddpCurrentCr * 100) / populationLakhs`):**
  - **25 of 26 districts mismatch by >1%** (e.g., `visakhapatnam`: `421,800` reported vs `529,121` implied [`-20.28%`]; `kakinada`: `312,400` vs `363,958` [`-14.17%`]). Only `srikakulam` matches (`180,100`, `0.00%`).
- **Historical Series (`buildHistory()`, L3–30):** 2019–2024 series are algebraically back-casted from 2025 using `realGrowthPct + 3.8%` nominal inflation and fixed COVID factors (`0.96` in 2020, `0.99` in 2021).

---

## 3. Historical Livestock Census & 13-to-26 Crosswalk (`src/data/apSupplemental.ts`)

- **Boundary Preservation:** `HISTORICAL_LIVESTOCK_13` strictly preserves the pre-2022 13-district geography without artificially disaggregating 2007/2019 counts into 26 districts.
- **Totals & Calculations Verified in Code:**
  - **2007:** Cattle `6,102,000`, Buffalo `9,498,500`, Total `15,600,500`
  - **2019:** Cattle `5,644,500` (`-7.50%`), Buffalo `8,428,200` (`-11.27%`), Total `14,072,700`
  - **Area Sum:** `160,205` km²; **Density:** `97.38` → `87.84` head/km²; **12-yr Total CAGR:** `-0.86%`.
- **Official Alignment Gap:** Per `docs/audit/DATA_QUALITY_AUDIT.md`, official 20th Livestock Census (2019) AP totals are ~`4.60M` cattle + `6.22M` buffaloes (~`10.82M`), so the bundled `14.07M` figures remain illustrative until official DAHD tables are ingested.
- **Crosswalk (`DISTRICT_CROSSWALK`):** 13 rows (`CW-01`–`CW-13`) sum to `680` mandals (`+1` above official `679`) and are honestly marked `'Pending Gazette Verification'`.

---

## 4. Client Handover Guidance

No unverified numbers were altered or fabricated. For production government deployment, replace `apDistricts.ts`, `apSupplemental.ts`, and `apGeoJson.ts` via the Admin Dataset Import & Override workflow or direct ingestion of verified AP DES, DAHD, AP Revenue Gazette (679 mandals), and Survey of India `EPSG:4326` GeoJSON files.
