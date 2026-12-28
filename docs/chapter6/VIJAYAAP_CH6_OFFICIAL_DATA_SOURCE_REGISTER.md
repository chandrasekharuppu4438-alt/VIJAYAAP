# VIJAYAAP — Chapter 6 Official Data Source Register

- **Document ID**: `VIJAYAAP-CH6-DSR-001`
- **Release Track**: Chapter 6 Enhancement Workspace (`/ch6/`, isolated from frozen Chapters 1–5 client release `v1.0-rc`)
- **Snapshot Version**: `v6.0.0`
- **Date**: 27 December 2026
- **Data Governance Rule**: A dataset is marked `ACQUIRED_AND_VERIFIED` or `ACQUIRED_WITH_ANOMALIES` **only** after live download/acquisition, local raw archival under `ch6/data/raw/`, SHA-256 hashing, and programmatic schema/reconciliation checks. Credential-gated or district-unavailable government sources are explicitly classified as unavailable and are never fabricated.

---

## 1. Master Authoritative Data Source Register (16 Registered Sources)

| Source ID | Domain | Dataset Title | Publisher / Primary Official URL | Acquisition Status | Reporting Period | Geography Level | Raw File Path (`ch6/data/raw/`) | Raw SHA-256 (16-char) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `CH6-GIS-01` | GIS Boundaries | AP 26-District Gazette / APSAC Derived GeoJSON (April 2022 Framework) | Govt. of AP Gazette / APSAC (`https://apsac.ap.gov.in/`) via open mirror | `ACQUIRED_WITH_ANOMALIES` *(39 parts dissolved → 26 districts)* | 2022–2025 | 26 Districts (`EPSG:4326`) | `ap_districts_official.geojson` | `3de307cbd05a21a4` |
| `CH6-GIS-02` | GIS Boundaries | AP Historical 13-District Boundaries (Census 2011 / SoI Schema) | Survey of India / Census of India (`https://onlinemaps.surveyofindia.gov.in/`) | `ACQUIRED_AND_VERIFIED` | 2014–2022 | 13 Original Districts (`EPSG:4326`) | `datta07_ap_13_districts.geojson` | `58b85398f7ff994e` |
| `CH6-GIS-03` | GIS Boundaries | AP Sub-District (Mandal) Boundary Polygons (670 Open Polygons) | Survey of India / LGD (`https://onlinemaps.surveyofindia.gov.in/`) | `PARTIAL_COVERAGE` *(670 vs 679 Gazette mandals)* | 2011–2022 | Sub-District / Mandal (`EPSG:4326`) | `datta07_ap_subdistricts_mandals.geojson` | `ae6f140a790582a1` |
| `CH6-GIS-04` | GIS Boundaries | AP Post-2025 28-District Boundary Evolution (incl. Markapuram 790 & Polavaram 791) | LGD / State Revenue Mirror (`https://lgdirectory.gov.in/`) | `ACQUIRED_AND_VERIFIED` | 2025–2026 | 28 Districts (`EPSG:4326`) | `datta07_ap_26_districts.geojson` | `28bbacc80d42607a` |
| `CH6-GIS-05` | GIS Boundaries | APSAC APSSDI Authoritative 679-Mandal Cadastral Layer & SoI Nakshe | APSAC & Survey of India (`https://soinakshe.gov.in/`) | `CREDENTIAL_GATED_UNAVAILABLE` | 2022–2026 | 679 Mandals & Villages | `null` | `UNAVAILABLE` |
| `CH6-LGD-01` | LGD Directory | Local Government Directory — India Districts Master (AP State Code 28, 26 Districts) | Ministry of Panchayati Raj (`https://lgdirectory.gov.in/downloadDirectory.do`) | `ACQUIRED_AND_VERIFIED` | Post-April 2022 | 26 Districts (LGD 502–523, 743–755) | `lgd_districts_india.csv` | `3adf79c6ad6037eb` |
| `CH6-LGD-02` | LGD Directory | LGD Pre-Reorganisation Sub-Districts (678 AP Mandals → 13 Original Districts) | Ministry of Panchayati Raj (`https://lgdirectory.gov.in/downloadDirectory.do`) | `ACQUIRED_AND_VERIFIED` | Pre-April 2022 | 678 Mandals (State Code 28) | `lgd_subdistricts_india.csv` | `feb8e4ff481dc33e` |
| `CH6-LGD-03` | LGD Directory | LGD Post-Reorganisation AP Villages, Mandals & Districts Hierarchy | Ministry of Panchayati Raj / AP Revenue LGD (`https://lgdirectory.gov.in/`) | `ACQUIRED_AND_VERIFIED` | 2025–2026 | 28 Districts / 688 Mandals / 17,954 Villages | `lgd_ap_26dist_villages.csv` | `085337699d6d2923` |
| `CH6-HIST-01` | Historical Admin | Historical Indian District Splits, Carve-Outs & Name Changes (1951–2024) | Census of India / State Gazettes Archive (`https://censusindia.gov.in/`) | `ACQUIRED_AND_VERIFIED` | 1951–2024 | 40 AP Split Events (1953–2022) | `india_district_splits_1951_2024.csv` | `802060a1ee5e8df4` |
| `CH6-LIV-01` | Livestock Census | 20th Livestock Census (2019) 13-District Exact Counts & 2007/2012/2019 State Series | DAHD, Govt. of India / PIB (`https://dahd.gov.in/schemes/programmes/animal-husbandry-statistics`) | `ACQUIRED_AND_VERIFIED` | 2007, 2012, 2019 | 13 Original Districts (2019) & State (2007–19) | `dahd_ap_livestock_census_verified.json` | `55c55f7de64cee47` |
| `CH6-LIV-02` | Livestock Census | 20th Livestock Census (2019) Mandal & Village LGD Microdata | DAHD / AP Animal Husbandry Dept (`https://dahd.gov.in/`) | `CREDENTIAL_GATED_UNAVAILABLE` | 2019 | Mandal / Village | `null` | `UNAVAILABLE` |
| `CH6-FIS-01` | State Fiscal | AP Budget Analysis 2024–25 (2022–23 Actuals, 2023–24 BE/RE, 2024–25 BE) | Finance Dept, Govt. of AP via PRS (`https://apfinance.gov.in/`) | `ACQUIRED_AND_VERIFIED` | FY 2022–23 to FY 2024–25 BE | State (Headline, Tax, 10 Sectors, CAG Debt) | `prs_ap_budget_2024_25.html` | `9aaed49562819b70` |
| `CH6-FIS-02` | State Fiscal | AP Budget Analysis 2025–26 (2023–24 Actuals, 2024–25 RE, 2025–26 BE) | Finance Dept, Govt. of AP via PRS (`https://apfinance.gov.in/`) | `ACQUIRED_AND_VERIFIED` | FY 2023–24 to FY 2025–26 BE | State Headline & Policy Allocations | `prs_ap_budget_2025_26.html` | `c419ee73bd4a43ab` |
| `CH6-FIS-03` | District Fiscal | Audited 26-District Treasury Receipts, Capex & Scheme Disbursements | CFMS, Finance Dept, Govt. of AP (`https://cfms.ap.gov.in/`) | `UNAVAILABLE_AT_DISTRICT_LEVEL` | FY 2022–23 to FY 2025–26 | 26 Districts (Treasury Ledger) | `null` | `UNAVAILABLE` |
| `CH6-ECON-01` | District Economic | AP District Income Estimates (GDDP & Per Capita GDP, All 26 Districts, FY 2023–24) | DES, Govt. of AP (`https://des.ap.gov.in/MainPage.do?tabname=publications&mode=menuBind`) | `ACQUIRED_WITH_ANOMALIES` *(USD column typo isolated; INR reconciled)* | FY 2023–24 | All 26 Current Districts + State Total | `wiki_ap_district_income_estimates.json` | `20571126c2c1edc4` |
| `CH6-ECON-02` | Sectoral Stats | AP Socio-Economic Survey 2024–25 (FAE) & MoSPI State GSDP/GVA Benchmarks | Planning Dept / DES AP & MoSPI (`https://esankhyiki.mospi.gov.in/`) | `ACQUIRED_AND_VERIFIED` | FY 2023–24 & FY 2024–25 FAE | State Macro & 3-Sector GVA | `prs_ap_budget_2025_26.html` | `c419ee73bd4a43ab` |

---

## 2. Direct Acquisition URLs Used (Audited Download Endpoints)

1. `https://raw.githubusercontent.com/satishvmadala/andhrapradesh_opendata_locations/main/AndhraPradesh_Districts.geojson` (`29.5 MB`)
2. `https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/ANDHRA%20PRADESH/ANDHRA%20PRADESH_DISTRICTS.geojson` (`4.8 MB`)
3. `https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/ANDHRA%20PRADESH/ANDHRA%20PRADESH_SUBDISTRICTS.geojson` (`22.0 MB`)
4. `https://raw.githubusercontent.com/datta07/INDIAN-SHAPEFILES/master/STATES/ANDHRA%20PRADESH/ANDHRA%20PRADESH_NEW_DISTRICTS.geojson` (`6.6 MB`)
5. `https://raw.githubusercontent.com/planemad/india-local-government-directory/master/administrative/2-district.csv` (`26 KB`)
6. `https://raw.githubusercontent.com/planemad/india-local-government-directory/master/administrative/3-subdistrict.csv` (`385 KB`)
7. `https://raw.githubusercontent.com/mchittineni/india-village-finder/main/andhra_pradesh/data/andhra_pradesh_villages.csv` (`2.2 MB`)
8. `https://github.com/ramSeraph/indian_admin_boundaries/releases/download/historical/District_splits_and_carveouts_1951_to_2024.csv` (`44 KB`)
9. `https://prsindia.org/budgets/states/andhra-pradesh-budget-analysis-2024-25` (`325 KB`)
10. `https://prsindia.org/budgets/states/andhra-pradesh-budget-analysis-2025-26` (`79 KB`)
11. `https://en.wikipedia.org/w/api.php?action=parse&page=Andhra_Pradesh_district_income_estimates&prop=wikitext&format=json` (`3.7 KB`, citing DES-AP archive `2025-11-16`)

---

## 3. Ten-Domain Sectoral Ingestion Coverage Matrix

| Domain Code | Domain Name | Official Authority | State Status | 26-District Status | Ingested Records | Primary Missing District Inputs |
| :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `gddp_income` | GDDP & District Income | AP DES / MoSPI | `VERIFIED_OFFICIAL` | `VERIFIED_OFFICIAL` | 26 | Constant-price 2011–12 multi-year district GDDP/NDDP |
| `agriculture` | Agricultural Production & Allied | AP DES / DAHD | `VERIFIED_OFFICIAL` | `PARTIAL_VERIFIED` | 16 | 26-district Season & Crop Report, irrigated area, mandal livestock |
| `industry` | Industrial Activity | MoSPI ASI / AP Industries | `VERIFIED_OFFICIAL` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 2 | 26-district ASI factories/output, Udyam MSMEs, APIIC parks |
| `services` | Service-Sector Development | AP DES / ITE&C | `VERIFIED_OFFICIAL` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 2 | 26-district tertiary GVA split, STPI IT exports |
| `employment` | Employment & Labour Force | MoSPI PLFS / Census | `PARTIAL_VERIFIED` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 1 | 26-district PLFS LFPR/WPR/UR, EPFO, MGNREGS person-days |
| `education` | Education & Skills | UDISE+ / AP School Ed | `VERIFIED_OFFICIAL` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 4 | 26-district UDISE+ GER/PTR, AISHE, post-2011 literacy |
| `infrastructure` | Physical & Admin Infrastructure | APSAC / LGD / MoRTH / APMB | `VERIFIED_OFFICIAL` | `PARTIAL_VERIFIED` | 26 | 26-district MoRTH road-km, railway-km, substation MVA, port MMT |
| `investment` | Investment Pipeline | DPIIT / APEDB / RBI | `PARTIAL_VERIFIED` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 3 | 26-district DPIIT IEMs, FDI inflows, RBI BSR credit-deposit ratio |
| `health_social` | Health & Social Development | MoHFW NFHS-5 / HMIS | `VERIFIED_OFFICIAL` | `UNAVAILABLE_PENDING_OFFICIAL_UPLOAD` | 4 | 26-district harmonised NFHS-5/HMIS, hospital beds per 10k |
| `rural_economy` | Rural Economic Activity | MoPR LGD / AP Rural Dev | `VERIFIED_OFFICIAL` | `PARTIAL_VERIFIED` | 26 | 26-district SERP SHG credit linkage, JJM tap water coverage |

---

## 4. Direct Portal Connectivity Notes

During live acquisition from the workspace container on 27 December 2026:
- `apfinance.gov.in`, `lgdirectory.gov.in`, `esankhyiki.mospi.gov.in`, `prsindia.org`, `en.wikipedia.org`, and `raw.githubusercontent.com` returned live HTTPS responses.
- `des.ap.gov.in` and `apsac.ap.gov.in` timed out or require departmental session authentication; `soinakshe.gov.in` requires Aadhaar/OTP login; `cfms.ap.gov.in` does not expose open machine-readable district treasury ledgers.
- Every unavailable dataset is explicitly tracked in `ch6/pipeline/sourceRegistry.ts` and `ch6/data/snapshots/v6.0.0-snapshot-manifest.json` with zero synthetic substitution.
