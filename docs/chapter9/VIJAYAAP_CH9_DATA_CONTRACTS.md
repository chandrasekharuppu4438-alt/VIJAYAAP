# VIJAYAAP — Chapter 9 Shared Data Contracts & Epistemic Governance

**Contract Version:** `2.0.0` (`VIJAYAAP-Unified-RC-9.0.0`)  
**Implementation Module:** `/ch9/contracts/unifiedContracts.ts`  
**Data Adapter:** `/ch9/services/officialDataAdapter.ts`

---

## 1. Epistemic Classification Standard

Every quantitative record, derived index, forecast, scenario output, and unavailability marker across `/api/v2/*` carries one of six strictly typed epistemic classes defined in `DataEpistemicClass`:

| Epistemic Class | Definition | Representative Examples in VIJAYAAP |
| :--- | :--- | :--- |
| `OFFICIAL_OBSERVATION` | Unmodified figure directly extracted from a verified, SHA-256-checked Chapter 6 government dataset | FY 2023–24 DES District GDDP (`₹14,22,096 Cr` state total), 20th Livestock Census 2019 13-district totals (`33,968,690`), Gazette 679 mandals, RBI/AP Budget state fiscal headline |
| `DERIVED_CALCULATION` | Deterministic mathematical computation performed solely on `OFFICIAL_OBSERVATION` records | District state-share `%`, per-capita GDDP rank, sector composition shares, Herfindahl-Hirschman concentration index (HHI) |
| `MODEL_ESTIMATE` | Calibrated analytical estimate or ML/econometric output clearly separated from official statistical releases | Chapters 1–5 calibrated 2024–25 baseline indicators, SHAP factor attributions, investment readiness composite scores |
| `CONDITIONAL_PROJECTION` | Forward-looking trajectory conditioned on explicit assumptions and macroeconomic inputs | Vision 2047 growth pathways (`7.2%` baseline vs. `12.5%` / `15%` aspirational), Monte Carlo / stress-test bands |
| `ILLUSTRATIVE_ASSUMPTION` | User-adjustable or benchmark scenario parameter used for policy what-if simulation | Scenario capex outlay (`₹5,000 Cr`), employment elasticity multipliers, sector shock percentages |
| `UNAVAILABLE_OFFICIAL_DATA` | Explicit non-fabricated placeholder indicating an official dataset has not yet been published by government agencies | Post-2022 26-district 2019 Livestock Census microdata; official district-level CFMS revenue/expenditure actuals; official 26-district Survey of India / APSAC polygon shapefiles |

---

## 2. Canonical Response Envelope (`UnifiedResponseEnvelope<T>`)

All JSON responses from `/api/v2/*` conform to a single predictable contract:

```ts
export interface UnifiedResponseEnvelope<T> {
  contractVersion: '2.0.0';
  releaseCandidate: 'VIJAYAAP-Unified-RC-9.0.0';
  epistemicClass: DataEpistemicClass;
  snapshotVersion: 'v6.0.0';
  generatedAt: string; // ISO-8601 UTC
  sourceSummary: string[];
  data: T;
}
```

---

## 3. Core Canonical Entity Schemas

### 3.1 `UnifiedDistrictIdentity`
- `districtId`: Canonical kebab-case slug (`26/26` identical match across Chapters 1–5 and Chapter 6/7).
- `districtName`: Official Andhra Pradesh district name.
- `region`: One of `North Andhra`, `Coastal Andhra`, `Rayalaseema`.
- `lgdDistrictCode`: Official Local Government Directory district code (from Chapter 6 Gazette crosswalk).
- `pre2022ParentDistricts`: Explicit array of parent undivided districts (13-district lineage) for historical traceability.
- `mandalCount`: Official mandal count totaling **679** across all 26 districts.

### 3.2 `UnifiedDistrictRecord` (Strict Period & Provenance Separation)
To guarantee that official statistics and calibrated analytical baselines are never blended into a single ambiguous field, `UnifiedDistrictRecord` isolates them into distinct sub-objects:

- **`identity`**: `UnifiedDistrictIdentity`.
- **`officialEconomics2023_24`** (`OFFICIAL_OBSERVATION` / `DERIVED_CALCULATION`):
  - `fiscalYear`: `'2023-24'`
  - `gddpCurrentCr`: Official DES GDDP in ₹ Crore (sum across 26 districts = **₹14,22,096 Cr**).
  - `primarySharePct`, `secondarySharePct`, `tertiarySharePct`, `stateSharePct`, `perCapitaIncomeInr`.
  - `provenance`: Source dataset ID + snapshot `v6.0.0`.
- **`calibratedBaseline2024_25`** (`MODEL_ESTIMATE`):
  - Preserves the complete Chapters 1–5 analytical baseline fields (`gsdpCr`, `growthRatePct`, `creditDepositRatio`, `industrialCorridorScore`, etc.) with `reportingPeriod: '2024-25 (Calibrated Analytical Baseline)'`.
- **`gisProfile`**:
  - Official `EPSG:4326 (WGS84)` 26-district centroid & administrative coverage metadata plus Gazette 679-mandal hierarchy.
  - Explicit flag noting boundary geometry provenance (`OFFICIAL_OBSERVATION` for 13-district Survey/GeoJSON reference and 26-district Gazette attributes; official 26-district APSAC/Survey of India polygon release tracked as pending external data).
- **`unavailableOfficialData`**:
  - Structured array documenting unavailable district-level official series (`2019_LIVESTOCK_26_DISTRICT`, `DISTRICT_CFMS_FISCAL_LEDGER`, `SOI_26_DISTRICT_POLYGONS`) with explicit `epistemicClass: 'UNAVAILABLE_OFFICIAL_DATA'`.

### 3.3 Analytical, Investment, Scenario & Governance Contracts
- **Investment Prioritization (`UnifiedInvestmentMatrix`)**: 26 ranked districts with deterministic composite readiness score, sector suitability tags, official GDDP weight, infrastructure score, and epistemic labels on every factor.
- **Scenario Simulation Request (`ScenarioSimulationInputSchema` — Zod)**:
  - `targetType`: `'district' | 'region' | 'state'`
  - `targetId`: Validated slug or `'state'`
  - `sector`: Validated sector enum
  - `investmentCr`: Finite bounded number (`10` to `500,000` ₹ Cr)
  - `horizonYears`: Integer (`1` to `25`)
  - Returns `CONDITIONAL_PROJECTION` impacts (e.g., preset `north-andhra-industrial`: `Visakhapatnam (North Andhra)` baseline `₹3,013,815 Cr` → scenario `₹8,001,297 Cr` over horizon) alongside explicit assumptions and sensitivity bounds.
- **Agentic AI Task & Governance (`UnifiedAiTaskRequestSchema` & `UnifiedAiDecisionSchema` — Zod)**:
  - Enforces strict workflow ID allowlist (7 audited Chapter 6/7 workflows), bounded prompt length (`10–2,000` chars), validated `districtId`, and strict `APPROVED | REJECTED` decision enum with mandatory reviewer notes.
  - Rejects `APPROVED` if `antiFabricationPassed !== true` (`HTTP 409 Conflict`) and locks finalized decisions against overwrite (`HTTP 409 Conflict`).

---

## 4. Zero-Duplication Raw Dataset Governance

`/ch9/services/officialDataAdapter.ts` consumes `/ch6/data/snapshots/v6.0.0-snapshot-manifest.json` directly:
- Filters `manifest.datasets` where `layer === 'raw'` (**13 manifest entries** spanning **12 unique physical files**, ~65 MB total).
- Computes live cryptographic SHA-256 hashes on demand (`GET /api/v2/health`, `GET /api/v2/provenance`) and verifies `13 / 13` exact digest matches against `v6.0.0`.
- Zero raw CSV, JSON, PDF, or GeoJSON files are copied into `/ch9/`, preventing drift and guaranteeing a single authoritative source of truth.
