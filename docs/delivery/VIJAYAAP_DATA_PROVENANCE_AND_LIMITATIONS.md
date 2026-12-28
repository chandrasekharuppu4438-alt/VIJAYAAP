# VIJAYAAP — Data Provenance, Methodology & External Limitations

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform

---

## 1. Provenance Classification Standard

Every KPI, chart, table, AI output, and exported report in VIJAYAAP distinguishes between five transparent provenance categories:

1. **Official Government Data (Ingested Override):** Admin-verified records uploaded via the SHA-256 Official CSV Importer (`BI, Exports & Batch`) or GeoJSON boundary uploader (`GIS & Spatial Map`) and published to Firestore `/districtOverrides/{districtId}`.
2. **Calibrated Analytical Baseline (2024–25):** Structured 26-district research baseline (`src/data/apDistricts.ts`) calibrated to AP Socio-Economic Survey and DES conventions, clearly labeled as baseline data pending official raw file ingestion.
3. **Historical Observations (13-District Preserved):** 2007 vs 2019 Cattle & Buffalo census baseline (`src/data/apSupplemental.ts`) strictly preserving the pre-2022 13-district geography without unverified artificial disaggregation.
4. **Derived Analytics:** Deterministic metrics computed live from baseline/override inputs — Composite DEI (6-dimension min-max weighted score), Diversification (`1 - HHI*`), Composite Risk Score, Moran's I, and Haversine geodesic catchments.
5. **Conditional Models & Forecasts:** Statistical forecasts (Holt Damped-Trend ETS with 80%/95% empirical intervals), ML diagnostics (Random Forest, GBDT, SHAP, Isolation Forest, Spatial GCN), DCF/Monte Carlo simulations, and Phase 12–19 policy/fiscal/energy/water/workforce scenarios.

---

## 2. Canonical Data Source Registry

| ID | Source Name | Publisher | Period | Geography | Unit / Format | Update Cadence | Classification | Limitations |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **DS-001** | AP Socio Economic Survey | Planning Dept, Govt. of AP | 2024–25 | State & 26 Districts | INR Cr, INR/capita, % (PDF/XLSX) | Annual | Calibrated Baseline | Pending official raw DES CSV ingestion via Admin Importer |
| **DS-002** | AP DES Statistical Portal | Directorate of Economics & Statistics | 2019–25 | District & Mandal | Crores, Ha, % (CSV/XLSX) | Annual | Pending Ingestion | Raw mandal-level crop/price tables not bundled |
| **DS-003** | MoSPI eSankhyiki Catalogue | MoSPI, Govt. of India | 2024 | State & National | 2011–12 Base Index (JSON) | Quarterly / Annual | Pending Ingestion | Used for 2011–12 constant-price deflator methodology |
| **DS-004** | 20th Livestock Census | Dept. of Animal Husbandry & Dairying | 2019 | 13 Original Districts | Headcount, Density/km² (CSV/PDF) | Quinquennial | Calibrated Baseline | Preserved at 13-district level; 26-district split unavailable |
| **DS-005** | 18th Livestock Census | Dept. of Animal Husbandry & Dairying | 2007 | 13 Original Districts | Headcount (PDF/CSV) | Historical | Calibrated Baseline | Baseline for 2007–2019 12-year CAGR comparison |
| **DS-006** | Census of India & Handbooks | Registrar General of India | 2011 (Proj. 2024) | District / Mandal | Lakhs, % Literacy/Urban (XLSX/CSV) | Decennial | Pending Ingestion | 2024 population & literacy figures are projected baselines |
| **DS-007** | Survey of India / AP Revenue Boundaries | SOI / APSAC / AP Revenue Dept | 2022–25 | 26 Current Districts (EPSG:4326) | GeoJSON / Shapefile | On Reorganisation | **BLOCKED BY EXTERNAL DATA** | Illustrative WGS84 polygons used; runtime GeoJSON override ready |
| **DS-008** | OpenStreetMap & APMB Infrastructure | OSM / AP Maritime Board | 2025 | Point & Network Layers | WGS84 Coordinates, km (GeoJSON) | Continuous | Pending Ingestion | 9 canonical AP ports/airports/SEZs embedded for geodesic buffers |

---

## 3. Explicit External Data Dependencies (`BLOCKED BY EXTERNAL DATA`)

VIJAYAAP **does not fabricate** the following three external official datasets and explicitly discloses their status across the Executive Dashboard, GIS workspace, Livestock workspace, AI Research Assistant, PDF/Excel/Markdown exports, and this governance document:

1. **Official SOI / APSAC District & Mandal Boundaries:** Authoritative Survey of India / APSAC 26-district and 679-mandal GeoJSON polygons are not publicly bundled. The GIS module clearly labels its built-in map as illustrative boundaries and provides a client-side `.geojson` uploader so official polygons can be overlaid immediately once obtained.
2. **Official 26-District Livestock Disaggregation:** DAHD 2007 and 2019 censuses were published under the pre-April 2022 13-district structure. VIJAYAAP preserves the original 13-district counts intact; the Dairy Value-Chain studio explicitly labels its 13→26 mandal-weighted reallocation as a **modeled estimate**.
3. **Official District-Level Fiscal Actuals:** Authoritative AP Finance Department district-level revenue/expenditure actuals are not publicly bundled. The Executive Dashboard displays an explicit `District fiscal actuals: pending official ingestion` disclosure, and the State Fiscal FRBM Simulator explicitly labels its 2025–2035 debt/buoyancy outputs as **conditional scenario models**.
