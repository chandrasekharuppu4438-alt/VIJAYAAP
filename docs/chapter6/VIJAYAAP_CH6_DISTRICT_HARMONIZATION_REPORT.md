# VIJAYAAP — Chapter 6 Official GIS & District Harmonization Report

- **Document ID**: `VIJAYAAP-CH6-DHR-002`
- **Snapshot Version**: `v6.0.0`
- **Canonical Baseline**: April 4, 2022 Andhra Pradesh Administrative Reorganisation (**26 Districts, 679 Mandals**, State LGD Code `28`)
- **Generated From**: `ch6/pipeline/geoValidator.ts`, `ch6/pipeline/harmonizationEngine.ts`, `ch6/data/derived/gis_validation_reports.json`, `ch6/data/derived/mandal_crosswalk_lgd.json`

---

## 1. Executive Summary of Geospatial Validation

Chapter 6 acquired and validated **four independent authoritative boundary layers** in `EPSG:4326` (WGS84) alongside **three official Ministry of Panchayati Raj LGD administrative tables** and the **1951–2024 historical district split register**.

| Boundary Layer | Raw File (`ch6/data/raw/`) | Raw Features | Validated Units | CRS Status | Rings Closed | Within AP Bounds | Computed Geodesic Area (km²) | Coverage Status |
| :--- | :--- | ---: | ---: | :--- | :---: | :---: | ---: | :--- |
| **AP 26-District Dissolved (Canonical 2022)** | `ap_districts_official.geojson` | 39 | **26** | `RFC7946_WGS84_EPSG4326` | Yes | Yes | **163,888.46** | **Complete (26/26)** |
| **AP 13-District Historical (2014–2022)** | `datta07_ap_13_districts.geojson` | 13 | **13** | `EXPLICIT_EPSG4326` | Yes | Yes | **163,724.95** | **Complete (13/13)** |
| **AP Sub-District / Mandal Polygons** | `datta07_ap_subdistricts_mandals.geojson` | 670 | **670** | `EXPLICIT_EPSG4326` | Yes | Yes | **163,725.88** | **Partial (670/679)** |
| **AP Post-2025 28-District Evolution** | `datta07_ap_26_districts.geojson` | 28 | **28** | `EXPLICIT_EPSG4326` | Yes | Yes | **163,776.77** | **Evolution Layer (28/28)** |

### Cross-Layer Geodesic Area Consistency
- All four independent geospatial layers agree on Andhra Pradesh's total area within **0.10%** (`163,724.95 km²` to `163,888.46 km²`), consistent with the official Census/Survey of India land area (`162,975 km²`) plus coastal estuarine/island polygons.
- **Dissolved AP 26-District Bounding Box**: `[76.760012°E, 12.624011°N]` to `[84.765077°E, 19.166914°N]` across **227,136 vertices** with **0 zero-area features**.
- **Topology Remediation Performed (No Fabrication)**: The raw APSAC/Gazette GeoJSON (`ap_districts_official.geojson`) stored coastal islands and exclaves across **39 separate Polygon features** for 26 districts (e.g., East Godavari, Krishna, Parvathipuram Manyam, Prakasam, Alluri Sitharama Raju, Chittoor). `geoValidator.ts` dissolved these multi-part rows into **26 exact `Polygon`/`MultiPolygon` features** keyed by Ministry of Panchayati Raj LGD district codes (`502–523`, `743–755`) in `ch6/data/cleaned/ap_26_districts_dissolved_epsg4326.geojson`.

---

## 2. Three Administrative Geography Epochs Discovered & Reconciled

A major empirical discovery of Chapter 6's live LGD and GIS audit is the existence of **three distinct administrative boundary epochs** in public official directories:

1. **Epoch 1 — Pre-April 2022 (13 Original Districts, 678 Pre-2022 LGD Mandals, 670 Open Mandal Polygons)**:
   - Governs the 2007, 2012, and 2019 Livestock Censuses, Census 2011, and NFHS-5.
   - Predecessor LGD codes: `502` Anantapur, `503` Chittoor, `504` Y.S.R., `505` East Godavari, `506` Guntur, `510` Krishna, `511` Kurnool, `515` SPSR Nellore, `517` Prakasam, `519` Srikakulam, `520` Visakhapatnam, `521` Vizianagaram, `523` West Godavari.
2. **Epoch 2 — April 4, 2022 Reorganisation (Canonical 26 Districts, 679 Gazette Mandals)**:
   - Adds 13 new LGD district codes (`743` Parvathipuram Manyam through `755` Nandyal).
   - Serves as the **canonical VIJAYAAP analytical geography** matching DES FY 2023–24 District Income Estimates and all Chapters 1–5 workspaces.
   - Note: Real LGD mandal joining caught and corrected an off-by-one discrepancy in Eluru's April 2022 mandal count (`19` from West Godavari + `8` from Krishna = **`27`**, yielding an exact state total of **`679`** Gazette mandals).
3. **Epoch 3 — Post-2025 LGD Evolution (28 Districts, 688 Mandals, 17,954 Villages)**:
   - Observed in both `datta07_ap_26_districts.geojson` and `lgd_ap_26dist_villages.csv`: introduces **`Markapuram` (LGD `790`, 21 mandals)** carved from Prakasam and **`Polavaram` (LGD `791`, 12 mandals)** carved from the ASR/Eluru tribal belt.
   - Chapter 6 preserves the **canonical 26-district schema** for economic comparability while tracking `post2025DistrictLgdCode` on every mandal row in `ch6/data/derived/mandal_crosswalk_lgd.json`.

---

## 3. Validated LGD Mandal-by-Mandal Crosswalk (`13 Original → 26 Current`)

Using exact Ministry of Panchayati Raj `Sub-district LGD Codes`, Chapter 6 matched **677 of 678 (`99.85%`)** pre-April-2022 LGD mandals into the 26-district framework (`11` newer/urban split mandals out of `688` post-2025 mandals are transparently flagged as `UNMATCHED_NEW_OR_URBAN`):

| Original 13 District (LGD Code) | Pre-2022 LGD Mandals | Matched Mandals | Split Cardinality | Validated Successor 26-District Mandal Distribution | Proportional Disaggregation Allowed? |
| :--- | ---: | ---: | :---: | :--- | :---: |
| Srikakulam (`519`) | 38 | 38 | `1:3` | Srikakulam (30), Parvathipuram Manyam (4), Vizianagaram (4) | **NO** |
| Vizianagaram (`521`) | 34 | 34 | `1:2` | Vizianagaram (23), Parvathipuram Manyam (11) | **NO** |
| Visakhapatnam (`520`) | 47 | 46 | `1:3` | Anakapalli (24), Alluri Sitharama Raju (11), Visakhapatnam (11) | **NO** |
| East Godavari (`505`) | 64 | 64 | `1:4` | Kakinada (21), Konaseema (19), East Godavari (13), ASR (11) | **NO** |
| West Godavari (`523`) | 48 | 48 | `1:3` | West Godavari (20), Eluru (19), East Godavari (9) | **NO** |
| Krishna (`510`) | 53 | 53 | `1:3` | Krishna (25), NTR (20), Eluru (8) | **NO** |
| Guntur (`506`) | 58 | 58 | `1:3` | Palnadu (28), Guntur (18), Bapatla (12) | **NO** |
| Prakasam (`517`) | 56 | 56 | `1:2` | Prakasam (48*), Bapatla (8) *(includes post-2025 Markapuram 21)* | **NO** |
| SPSR Nellore (`515`) | 46 | 46 | `1:2` | SPSR Nellore (35), Tirupati (11) | **NO** |
| Kurnool (`511`) | 54 | 54 | `1:2` | Nandyal (29), Kurnool (25) | **NO** |
| Ananthapuramu (`502`) | 63 | 63 | `1:2` | Sri Sathya Sai (32), Ananthapuramu (31) | **NO** |
| Y.S.R. Kadapa (`504`) | 51 | 51 | `1:3` | YSR Kadapa (40), Annamayya (6), Tirupati (5) | **NO** |
| Chittoor (`503`) | 66 | 66 | `1:3` | Chittoor (27), Tirupati (20), Annamayya (19) | **NO** |
| **Total** | **678** | **677** | — | **All 26 Current Districts Covered** | **Prohibited** |

---

## 4. Historical Administrative Boundary Lineage (1953–2024)

Ingested from `india_district_splits_1951_2024.csv` (`40` Andhra Pradesh split records stored in `ch6/data/cleaned/historical_ap_district_splits.json`):
- **1953**: Khammam carved out of Warangal (undivided AP/Telangana lineage).
- **1970**: Ongole (renamed Prakasam) carved from Nellore/Guntur/Kurnool.
- **1978–1979**: Rangareddy carved from Hyderabad; Vizianagaram carved from Visakhapatnam and Srikakulam.
- **June 2, 2014**: Telangana bifurcated (10 districts separated; Andhra Pradesh retained 13 districts).
- **April 4, 2022**: 13 districts reorganised into 26 districts.
- **Post-2025 LGD Evolution**: Markapuram (`790`) and Polavaram (`791`) observed in LGD/GeoJSON evolution layers.

---

## 5. Remaining GIS Gaps (Explicitly Undisguised)

1. **9-Mandal Urban Cadastral Gap**: `datta07_ap_subdistricts_mandals.geojson` holds `670` official sub-district polygons vs `679` April-2022 Gazette mandals (`688` post-2025). The missing polygons represent urban mandal subdivisions (e.g., Vijayawada, Guntur, Visakhapatnam, Tirupati urban splits) that require authenticated APSAC APSSDI or Survey of India Nakshe downloads. No synthetic polygons were fabricated.
2. **Exact Gazette PDF Mandal Re-Verification**: All 26 AP Extraordinary Gazette PDFs are catalogued in the source register for optional manual revenue-division legal cross-audit.
