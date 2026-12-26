# Data Quality & Geographic Validation Audit

**Audit Scope:** All 26 current Andhra Pradesh district records (`src/data/apDistricts.ts`), 13 original district Livestock Census records (`src/data/apSupplemental.ts`), 13-to-26 District Reorganisation Crosswalk, and Policy/Source registries.

---

## 1. Executive Data Integrity Verdict

**CRITICAL FINDING:** None of the numerical indicator series currently committed in `src/data/apDistricts.ts` or `src/data/apSupplemental.ts` are ingested from verified official government CSV/XLSX/PDF files with source checksums. They are **hand-calibrated research baseline datasets** structured after official schemas. While suitable for UI prototyping, **they must NOT be represented as official AP DES, MoSPI, Census of India, or DAHD statistics.**

---

## 2. 26-District Dataset Audit (`src/data/apDistricts.ts`)

### Aggregate State Reconciliation Check (Executed via `npx tsx`)

| Metric | Current Codebase Sum (26 Districts) | Official Reference Benchmark | Variance / Status |
| :--- | ---: | ---: | :--- |
| District Count | `26` | `26` (Post-April 2022) | **Verified Match** (All 26 official names present) |
| Total Area (`areaSqKm`) | `162,964 km²` | `162,975 km²` (AP Official) | `-11 km²` (`-0.01%`) — Close, requires official Gazette check per district |
| Total Mandals (`mandals`) | `680` | `679` (AP Revenue Dept) | **`+1` discrepancy** — requires mandal-level Gazette audit |
| Total Population (`populationLakhs`) | `497.99 Lakhs` (~4.98 Cr) | `495.77 Lakhs` (2011 Census) / ~`534 Lakhs` (2024 Projected) | Mixed reference period (2011 Census scale paired with 2024–25 GDDP!) |
| Aggregate GDDP Current (`gddpCurrentCr`) | `₹16,82,420 Cr` (`₹16.82 Lakh Cr`) | ~`₹14.4–16.0 Lakh Cr` (AP GSDP 2023–25 estimates) | Plausible macro order of magnitude, but **unverified district shares** |
| Sector GVA Sum (`Agri+Ind+Serv`) | `100.0%` for all 26 rows | `100.0%` | **Internally consistent (0 errors)** |

### Critical Quantitative Anomalies Detected

1. **PCI vs NDDP/Population Identity Failure (25 of 26 Districts Fail >1% Check)**:
   - Economic identity (Chapter 13.3): $\text{PCI} = \frac{\text{NDDP (Cr)} \times 10^7}{\text{Population (Lakhs)} \times 10^5} = \frac{\text{NDDP (Cr)} \times 100}{\text{Population (Lakhs)}}$.
   - **25 out of 26 districts** violate this identity by more than 1%, because `populationLakhs` reflects ~2011 Census scale while `perCapitaIncomeRs` and `gddpCurrentCr` were entered independently for 2024–25:
     - **Visakhapatnam**: Reported PCI `₹4,21,800` vs Implied `₹5,29,121` (`-20.3%` gap)
     - **Parvathipuram Manyam**: Reported PCI `₹1,48,200` vs Implied `₹1,79,243` (`-17.3%` gap)
     - **Kakinada**: Reported PCI `₹3,12,400` vs Implied `₹3,63,958` (`-14.2%` gap)
     - **Alluri Sitharama Raju**: Reported PCI `₹1,41,600` vs Implied `₹1,61,792` (`-12.5%` gap)
     - **Anakapalli**: Reported PCI `₹2,68,400` vs Implied `₹3,03,301` (`-11.5%` gap)
2. **Synthetic Uniform Ratios Across All 26 Districts**:
   - `nddpCurrentCr / gddpCurrentCr` is identically **`0.900`** across all 26 districts (flat 10% depreciation deduction instead of actual DES CFC estimates).
   - `gddpConstantCr / gddpCurrentCr` lies strictly in **`[0.641, 0.643]`** across all 26 districts (uniform state deflator rather than sector-weighted district deflators).
3. **Synthetic Historical Time Series (`buildHistory()`, lines 3–30)**:
   - All 2019–2024 historical records are algebraically back-casted from 2025 values using `realGrowthPct + 3.8%` nominal inflation and fixed `0.96` (2020) / `0.99` (2021) COVID factors. They are **not** observed annual AP DES statistics.
4. **Composite Component Scores (0–100)**:
   - `cropProductivityScore`, `livestockDensityIndex`, `manufacturingIndex`, `msmeDensityScore`, `roadDensityIndex`, `portRailAccessScore`, `powerWaterReadiness`, `healthcareEducationIndex`, `rainfallVariabilityRisk`, and `dataQualityScore` are all **illustrative pre-scaled numbers** lacking raw source numerators/denominators and publication citations.

---

## 3. Indicator Provenance & Validation Register

| Indicator | Current Source in Code | Ref. Year | Unit | Price Basis | Classification | Validation Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| District Names, Codes, HQ, Region | `src/data/apDistricts.ts` | 2022–25 | String | N/A | **Official (26 Districts)** | **VERIFIED** (Names & HQs match post-2022 AP structure) |
| `areaSqKm`, `mandals` | `src/data/apDistricts.ts` | 2022 | km² / Count | N/A | **Estimated / Near-Official** | **NEEDS GAZETTE RECONCILIATION** (680 vs 679 mandals) |
| `populationLakhs` | `src/data/apDistricts.ts` | ~2011 Scale | Lakhs | N/A | **Unaligned Baseline** | **TEMPORAL MISMATCH** with 2024–25 GDDP |
| `gddpCurrentCr` | `src/data/apDistricts.ts` | 2024–25 | INR Crore | Current | **Illustrative / Calibrated** | **UNVERIFIED** (Requires AP DES District Domestic Product tables) |
| `gddpConstantCr` | `src/data/apDistricts.ts` | 2024–25 | INR Crore | Constant (2011–12) | **Calculated (Uniform ~0.642×)** | **SYNTHETIC** |
| `nddpCurrentCr` | `src/data/apDistricts.ts` | 2024–25 | INR Crore | Current | **Calculated (Uniform 0.90×)** | **SYNTHETIC** |
| `perCapitaIncomeRs` | `src/data/apDistricts.ts` | 2024–25 | INR / yr | Current | **Illustrative / Inconsistent** | **FAILS NDDP/POP IDENTITY** in 25/26 districts |
| `history[]` (2019–2024) | `buildHistory()` | 2019–24 | INR Cr / INR | Current & Constant | **Synthetically Back-casted** | **NOT OBSERVED DATA** |
| `agricultureSharePct`, `industrySharePct`, `servicesSharePct` | `src/data/apDistricts.ts` | 2024–25 | % of GVA | Current | **Illustrative / Calibrated** | **UNVERIFIED** (Internally sums to 100%) |
| Infrastructure & Domain Indices (10 fields) | `src/data/apDistricts.ts` | 2024–25 | 0–100 Index | N/A | **Illustrative** | **UNVERIFIED** (Raw denominators missing) |
| `DATA_SOURCE_REGISTRY` (`DS-001`–`DS-008`) | `src/data/apSupplemental.ts` | 2007–25 | Metadata | N/A | **Mock Registry Status** | **MISLEADING STATUS:** Marks datasets `PUBLISHED`/`VALIDATED` despite no files in `datasets/raw/` and no SHA-256 checksums |

---

## 4. Historical Livestock Census (2007 vs 2019) & Crosswalk Audit

### 13 Original Districts Livestock Audit (`HISTORICAL_LIVESTOCK_13`)
- **Geography Preserved Correctly**: Retains all 13 original districts (pre-April 2022) without artificially dividing historical totals across 26 current districts — **PASSES Chapter 10.6 design rule**.
- **Executed Totals (`npx tsx`)**:
  - Cattle: `6,102,000` (2007) → `5,644,500` (2019) (`-7.5%`)
  - Buffalo: `9,498,500` (2007) → `8,428,200` (2019) (`-11.3%`)
  - Sum of 13-district areas: `160,205 km²` (note: differs by `2,759 km²` from the 26-district sum `162,964 km²` — historically Polavaram/Khammam 7-mandal merger in 2014 accounts for ~2,700 km² difference between 2011/2014 AP areas, which should be documented explicitly!).
- **CRITICAL DATA ACCURACY FINDING**: Official 20th Livestock Census (2019, Department of Animal Husbandry & Dairying, Govt. of India) reports Andhra Pradesh state totals of approximately **4.60 million cattle** and **6.22 million buffaloes** (combined ~10.82M), whereas the current file sums to **5.64 million cattle** and **8.43 million buffaloes** (combined 14.07M). Therefore, `HISTORICAL_LIVESTOCK_13` values are **illustrative estimates and MUST be replaced** with verified official 18th (2007) and 20th (2019) Livestock Census tables before research publication.

### 13-to-26 District Crosswalk Audit (`DISTRICT_CROSSWALK`)
- **Internal Mandal Sum**: The 13 crosswalk rows sum to `680` mandals, matching `AP_DISTRICTS` (`680`).
- **Authoritative Reconciliation Gaps**:
  1. Official Andhra Pradesh administrative count is **679 mandals** (not 680).
  2. Specific mandal-transfer counts (e.g., `Srikakulam -> Vizianagaram (4 mandals)`, `East Godavari (10)` vs `West Godavari -> East Godavari (9)`, `Prakasam -> SPSR Nellore (5)`) are **unverified** against the official Andhra Pradesh District Reorganisation Gazette Notifications (G.O.Ms.No. 176–201, April 2022) and carry `"Verified Official"` status prematurely. They should be downgraded to `"Pending Gazette Verification"` until reconciled with official Revenue Department mandal tables.

---

## 5. Required Data Remediation Actions

1. Replace `"PUBLISHED"` / `"VALIDATED"` labels in `DATA_SOURCE_REGISTRY` with accurate lifecycle statuses (`DISCOVERED` until raw files and SHA-256 checksums exist in `datasets/raw/`).
2. Fix the **PCI = NDDP / Population** identity across all 26 districts (and adopt consistent projected 2024–25 district populations or explicitly store `populationYear` alongside `gddpYear`).
3. Ingest verified official CSV/XLSX tables for:
   - **DS-001 / DS-002**: AP Socio-Economic Survey 2024–25 & AP DES District Domestic Product (Current & Constant prices, multi-year panel).
   - **DS-004 / DS-005**: Official DAHD 18th (2007) and 20th (2019) Livestock Census district tables (13 original districts).
   - **DS-007**: Official AP Gazette 13-to-26 mandal crosswalk table (exact 679 mandals).
4. Remove synthetic back-casting in `buildHistory()` once real historical observations are acquired; preserve explicit `null` values with missingness flags (`NOT_REPORTED` / `BOUNDARY_CHANGE`) per Chapter 11.4.
