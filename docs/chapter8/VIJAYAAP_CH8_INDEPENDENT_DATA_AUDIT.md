# VIJAYAAP — Chapter 8 Independent Data Verification Audit

**Audit Phase:** Chapter 8 — Independent Validation, Integration & Release Engineering  
**Audit Harness:** `ch8/scripts/independentDataAndEconAudit.ts` & `ch8/tests/chapter8.validation.test.ts`  
**Audit Classification:** **`PASS`** (with two transparency notes documented below)  
**Chapter 6 Foundation Status:** `CHAPTER 6 DATA FOUNDATION: VERIFIED ONLY TO THE EXTENT OF REPRODUCED CHECKS.`

---

## 1. Independent Cryptographic Verification of All 13 Manifest Entries (`v6.0.0`)

Every raw entry in `ch6/data/snapshots/v6.0.0-snapshot-manifest.json` was independently hashed directly from disk using Node.js `crypto.createHash('sha256')` and byte-length checked without calling Chapter 7 loaders:

| # | Manifest Dataset ID | Exact Physical File (`ch6/data/raw/`) | Exact Bytes | Independently Recomputed SHA-256 | Match |
|---:|---|---|---:|---|---|
| 1 | `raw_ch6_gis_01` | `ch6/data/raw/ap_districts_official.geojson` | 29,503,742 | `3de307cbd05a21a4ef0b0410a22eed6ba6ef2c31cc82b8ecfb22df0a18104b01` | **PASS** |
| 2 | `raw_ch6_gis_02` | `ch6/data/raw/datta07_ap_13_districts.geojson` | 4,983,290 | `58b85398f7ff994e36a30e10a2d02dde5366621f61e6c0041755a2251616afce` | **PASS** |
| 3 | `raw_ch6_gis_03` | `ch6/data/raw/datta07_ap_subdistricts_mandals.geojson` | 22,973,339 | `ae6f140a790582a1b0dbc28c566a81b1634d14ddd1e677949f809f5c7166528b` | **PASS** |
| 4 | `raw_ch6_gis_04` | `ch6/data/raw/datta07_ap_26_districts.geojson` | 6,890,549 | `28bbacc80d42607ad7d231554e6f35bf7586b28679cb7ce0e5be25ddf43f5cd4` | **PASS** |
| 5 | `raw_ch6_lgd_01` | `ch6/data/raw/lgd_districts_india.csv` | 26,161 | `3adf79c6ad6037eb90ccb1f02c7a39d32e21d5f1368c913fdd975db2d53fc2d7` | **PASS** |
| 6 | `raw_ch6_lgd_02` | `ch6/data/raw/lgd_subdistricts_india.csv` | 393,946 | `feb8e4ff481dc33edb1fae3830a63eb4a78c52106f25f69a3f0cc435ac822989` | **PASS** |
| 7 | `raw_ch6_lgd_03` | `ch6/data/raw/lgd_ap_26dist_villages.csv` | 2,209,915 | `085337699d6d29234d89ae96a522f11decea36998f1b5cba8899d0e8288e5163` | **PASS** |
| 8 | `raw_ch6_hist_01` | `ch6/data/raw/india_district_splits_1951_2024.csv` | 44,153 | `802060a1ee5e8df40d99102eb3677262ef000520ac73d35e52b3245ffd8498fd` | **PASS** |
| 9 | `raw_ch6_liv_01` | `ch6/data/raw/dahd_ap_livestock_census_verified.json` | 6,302 | `55c55f7de64cee4729fef68bf4316d31a7b4bcc82417350daf88194e344ac3b0` | **PASS** |
| 10 | `raw_ch6_fis_01` | `ch6/data/raw/prs_ap_budget_2024_25.html` | 332,047 | `9aaed49562819b7007987d82ee96beb2f6e8b83fdf27fba45bb917a308a5139c` | **PASS** |
| 11 | `raw_ch6_fis_02` | `ch6/data/raw/prs_ap_budget_2025_26.html` | 80,661 | `c419ee73bd4a43abd6558ba86c34341ec90f91d5fd01046d181fa228369a802b` | **PASS** |
| 12 | `raw_ch6_econ_01` | `ch6/data/raw/wiki_ap_district_income_estimates.json` | 3,979 | `20571126c2c1edc4ef4a1ea205ff67e6a274407acc50a4574675eff9365935ed` | **PASS** |
| 13 | `raw_ch6_econ_02` | `ch6/data/raw/prs_ap_budget_2025_26.html` | 80,661 | `c419ee73bd4a43abd6558ba86c34341ec90f91d5fd01046d181fa228369a802b` | **PASS** |

**Audit Transparency Finding #1 (Manifest Deduplication Note):** All `13/13` raw manifest entries match their exact physical byte lengths and SHA-256 digests (`100%`). However, independent inspection revealed that `raw_ch6_fis_02` and `raw_ch6_econ_02` both reference the same underlying HTML file (`ch6/data/raw/prs_ap_budget_2025_26.html`, `80,661` bytes), meaning the 13 raw manifest entries map to **12 unique physical files** (with 7 additional unmanifested reference files also archived in `ch6/data/raw/` for 19 files total). Earlier Chapter 7 prose used simplified descriptive names instead of the literal filenames above; this audit establishes the exact canonical manifest paths.

---

## 2. Independent Record Count, Crosswalk & Geography Reconciliation

| Domain / Artifact | Independently Measured Value | Chapter 7 Reported Value | Status | Governance / Boundary Distinction |
|---|---:|---:|---|---|
| **Dissolved 26-District Polygons** (`ap_26_districts_dissolved_epsg4326.geojson`) | `26` MultiPolygons (`28` raw parts in `datta07_ap_26_districts.geojson`) | `26` canonical districts | **PASS** | Authentic EPSG:4326 boundary polygons (`163,888.46 km²`). |
| **Historical 13-District Polygons** (`datta07_ap_13_districts.geojson`) | `13` features | `13` historical districts | **PASS** | Authentic EPSG:4326 boundary polygons preserved for 2019 livestock density. |
| **Open Sub-District Polygons** (`datta07_ap_subdistricts_mandals.geojson`) | `670` polygons | `670` polygons | **PASS** | Missing `9` vs 2022 Gazette and `18` vs active LGD are **NOT fabricated**. |
| **April-2022 Gazette Mandals** | `679` mandals summed across 26 districts | `679` mandals | **PASS** | Administrative reference count — explicitly separated from polygons. |
| **Active Post-2025 LGD Mandals** | `678` in pre-2025 `lgd_subdistricts_india.csv`; `688` post-2025 tracked in GIS versioning | `688` active LGD mandals | **PASS** | Tracks post-2025 Markapuram (LGD 790) & Polavaram (LGD 791) separately. |
| **LGD Village Records** (`lgd_ap_26dist_villages.csv`) | `17,954` tabular rows | `17,954` villages | **PASS** | Explicitly marked `villageBoundaryGeometryAvailable: false` (never treated as polygons). |
| **FY 2023–24 DES 26-District GDDP Sum** | `₹14,22,096 Cr` (`26` unique LGD IDs, `0` duplicates) | `₹14,22,096 Cr` | **PASS** | Exact rupee-crore match across all 26 rows (printed state total `₹14,22,094 Cr`, `2 Cr` official rounding). |
| **20th Livestock Census (2019, 13 Districts)** | `33,968,690` (`4,600,087` cattle + `6,219,499` buffalo + `17,626,971` sheep + `5,522,133` goat) | `33,968,690` | **PASS** | Exact single-animal reconciliation across all 4 species and 13 original districts. |

**Audit Transparency Finding #2 (Chapter 7 Report Copy vs Verified Code):** Independent recalculation directly from `ap_26_districts_gddp_2023_24.json` confirms the exact weighted state average Per Capita GDP is **`₹2,66,995`** and the district PCI Gini is **`0.172`** (`0.1716` unrounded) — matching Chapter 7's executable code (`ch7/core/`, `ch7/web/` UI KPI card showing `₹2,66,995` and `Gini 0.1716`) identically, while flagging a minor prose copy error in the earlier Chapter 7 markdown report (`₹2,68,653` / `0.168`). Code outputs are verified accurate.

---

## 3. Anti-Fabrication & `UNAVAILABLE_OFFICIAL_DATA` Preservation Audit

Verified programmatically across all `26/26` district profiles (`ch7/tests/chapter7.test.ts` + `ch8/tests/chapter8.validation.test.ts`):
- `livestock.district26Actual2019.value === null` (`UNAVAILABLE_OFFICIAL_DATA`) — **26/26 PASS**
- `fiscal.districtAuditedRevenueCr / CapexCr / SchemeSpendCr === null` (`UNAVAILABLE_OFFICIAL_DATA`) — **26/26 PASS**
- `sectoralAvailability.districtAgricultureGvaCr / IndustryGvaCr / ServicesGvaCr === null` — **26/26 PASS**
- `infrastructure.roadDensityKmPer100SqKm / portThroughputMmt === null` — **26/26 PASS**
- `employmentAndSocial.plfsLfprPct / udiseGerSecondaryPct / nfhs5ImrPer1000 === null` — **26/26 PASS**
