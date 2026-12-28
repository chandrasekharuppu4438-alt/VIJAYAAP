# VIJAYAAP — Chapter 10 Data Quality & Provenance Audit

**Audit Source:** Live execution of `computeDataQualityScorecard()` from `/src/ingestion/dataQualityEngine.ts` (2026-12-27)  
**Certification Flag:** `isOfficialCertification: false`

---

## 1. Live Computed Quality Scorecard Summary (Root Phase 1–6 Dataset)

| Metric | Live Computed Value | Interpretation |
| :--- | :---: | :--- |
| **Weighted Overall Quality Score** | **`60.6 / 100`** | Weights: Source Reliability `0.30`, Geography Coverage `0.20`, Missing Data `0.25`, Validation Pass Rate `0.25` |
| Districts Covered | `26 / 26` | 100% coverage of reorganized AP districts |
| Mandals Reported (`AP_DISTRICTS` & `DISTRICT_CROSSWALK`) | **`680`** vs **`679` official** | `+1` mandal discrepancy pending Gazette verification |
| PCI Formula Reconciliation (`PCI = NDDP_Cr × 100 / Pop_Lakhs`) | **`1` matched / `25` mismatched** | `25 / 26` districts diverge `> 1%` |
| Aggregate Population (`populationLakhs`) | **`497.99 Lakhs`** | Reflects ~2011 Census scale paired with 2024–25 GDDP |
| 2019 Livestock Total (Cattle + Buffalo, 13 districts) | **`14,072,700`** vs **`10,819,586` official DAHD** | Diverges by `+3,253,114` (`4,600,087` cattle + `6,219,499` buffalo official) |
| Missing / Illustrative Registry Sources (`DATA_SOURCE_REGISTRY`) | **`11` missing/illustrative (`12 / 12` lack raw SHA-256)** | No raw official government files bundled in root `src/data/` |

---

## 2. Domain-by-Domain Provenance & Epistemic Classification

| Domain (`src/data/`) | Epistemic Classification | Quality Score | Key Findings & Limitations |
| :--- | :--- | :---: | :--- |
| **District Economic Accounts** (`GDDP`, `NDDP`, `PCI`, `GVA`) | `ILLUSTRATIVE` | **`56.98`** | `25/26` PCI mismatches; uniform `NDDP/GDDP` ratio (`~0.900`, span `0.0002`); 2019–2024 series back-casted via synthetic curves |
| **Demographics & Workforce** (`Population`, `Literacy`) | `ESTIMATED` | **`63.50`** | Aggregate `497.99 Lakhs` reflects ~2011 Census scale alongside 2024–25 economic baseline |
| **Historical Livestock Census** (`Cattle & Buffalo`, 2007 vs 2019) | `ILLUSTRATIVE` | **`51.50`** | Strictly preserves original 13-district geography (never artificially split across 26 districts), but bundled total (`14,072,700`) diverges from DAHD 20th Census (`10,819,586`) |
| **13-to-26 District & Mandal Crosswalk** | `OFFICIAL_PENDING_VALIDATION` | **`78.25`** | Sums to `680` mandals vs `679` official (G.O.Ms.No. 165–192, Apr 2022) |
| **District GeoJSON Polygons & Infrastructure Hubs** | `ILLUSTRATIVE` | **`52.75`** | Synthetic 8-vertex rings around estimated centroids (`src/data/apGeoJson.ts`); runtime `.geojson` upload supported |

---

## 3. Complete Validation Findings Emitted Live

1. **`boundary_consistency` (`warning`):** Mandal sum is `680` (crosswalk `680`) vs official `679` mandals across 26 districts (G.O.Ms.No. 165–192, Apr 2022).
2. **`year_consistency` (`warning`):** Aggregate population (`497.99 Lakhs`) reflects ~2011 Census scale while GDDP/PCI reflect 2024–25 baselines.
3. **`cross_source_reconciliation` (`warning`):** Bundled 2019 Cattle+Buffalo total (`1,40,72,700`) diverges from official DAHD 20th Livestock Census (`1,08,19,586`).
4. **`formula_validation` (`warning`):** `25/26` districts diverge `>1%` from `PCI = (NDDP_Cr × 100) / Population_Lakhs`.
5. **`historical_continuity` (`info`):** Uniform `NDDP/GDDP` ratio (`~0.900`, span `0.0002`) and back-casted 2019–2024 series detected pending official DES panel ingestion.
6. **`source_provenance` (`warning`):** `12/12` root registry sources (`DS-001`–`DS-012`) lack ingested official raw files & SHA-256 checksums.

---

## 4. External Official Data Gaps (Explicitly Disclosed as Missing)

No fabricated official records were inserted into the repository. The following remain unavailable from official public sources:
- **Post-2022 26-district disaggregated Livestock Census microdata.**
- **Official district-level CFMS fiscal actuals (revenue/expenditure ledgers).**
- **Authoritative Survey of India / APSAC 26-district & 679-mandal polygon shapefiles.**

*(Note: The separate co-located `/ch6/` directory houses an isolated `v6.0.0-snapshot-manifest.json` data foundation tested by `ch6/tests/chapter6.test.ts` (`9/9` pass); it has **not** replaced the root `src/data/` arrays in the Phase 1–6 production entrypoint.)*
