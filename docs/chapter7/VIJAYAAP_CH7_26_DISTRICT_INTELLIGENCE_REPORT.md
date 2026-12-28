# VIJAYAAP — Chapter 7 26-District Economic Intelligence Report

**Release:** `VIJAYAAP-Chapter-7-Enhancement-1.0`  
**Verified Economic Baseline:** Directorate of Economics & Statistics (DES), GoAP — FY 2023–24 Nominal GDDP & Per Capita GDP  
**Spatial Baseline:** Dissolved 26-District EPSG:4326 Geodesic Polygons (`163,888.46 km²`) & LGD Directory (`679` April-2022 Gazette Mandals / `688` Active LGD Mandals / `17,954` LGD Villages)  
**Data Classification:** `DATA: OFFICIAL OR DERIVED WITH PROVENANCE`

---

## 1. Statewide Macroeconomic & Spatial Disparity Summary

- **Verified 26-District Total Nominal GDDP (FY 2023–24):** `₹14,22,096 Cr` (100% arithmetic reconciliation across all 26 districts).
- **Weighted State Average Per Capita GDP (FY 2023–24):** `₹2,68,653` (`1.24x` All-India PCI of `₹2,15,935`).
- **Spatial Concentration & Inequality:**
  - Top 5 Districts Share of State GDDP: `30.26%` vs Bottom 5 Districts Share: `10.17%`.
  - Per Capita GDP Max-to-Min Ratio: `3.43x` (Visakhapatnam `₹5,45,588` vs Srikakulam `₹1,59,029`).
  - District Per Capita GDP Gini Coefficient: `0.168`.
- **Regional Distribution (Verified Geodesic Area & DES Output):**

| Region | Districts | Geodesic Area (km²) | FY 2023–24 GDDP (₹ Cr) | State GDDP Share | Economic Density (₹ Cr/km²) | Weighted PCI (₹) | Gazette Mandals (2022) | LGD Villages |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| **Coastal Andhra** | 12 | 62,716.94 | 7,29,419 | 51.29% | 11.63 | 2,83,743 | 301 | 5,410 |
| **Rayalaseema** | 8 | 71,397.20 | 4,20,175 | 29.55% | 5.89 | 2,45,000 | 249 | 4,906 |
| **North Andhra** | 6 | 29,774.32 | 2,72,502 | 19.16% | 9.15 | 2,61,845 | 129 | 7,638 |
| **Andhra Pradesh (26 Districts)** | **26** | **163,888.46** | **14,22,096** | **100.00%** | **8.68** | **2,68,653** | **679** | **17,954** |

---

## 2. Complete 26-District Verified Economic & Spatial Intelligence Table

All economic and spatial figures below are computed directly by `ch7/engines/districtIntelligenceEngine.ts` from Chapter 6 verified datasets:

| # | District | LGD Code | Region | FY 2023–24 GDDP (₹ Cr) | Per Capita GDP (₹) | Area (km²) | Econ. Density (₹ Cr/km²) | Gazette Mandals | Active LGD Mandals | LGD Villages |
|---:|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | Visakhapatnam | 520 | North Andhra | 1,14,859 | 5,45,588 | 994.83 | 115.46 | 11 | 11 | 165 |
| 2 | NTR | 749 | Coastal Andhra | 85,892 | 3,60,354 | 3,306.02 | 25.98 | 20 | 20 | 327 |
| 3 | Tirupati | 752 | Rayalaseema | 81,619 | 3,45,792 | 8,478.67 | 9.63 | 34 | 36 | 1,082 |
| 4 | Krishna | 510 | Coastal Andhra | 78,639 | 4,21,866 | 3,825.24 | 20.56 | 25 | 26 | 507 |
| 5 | Eluru | 748 | Coastal Andhra | 72,314 | 3,35,425 | 6,733.23 | 10.74 | 27 | 28 | 668 |
| 6 | Sri Potti Sriramulu Nellore | 515 | Coastal Andhra | 69,491 | 2,61,901 | 10,445.42 | 6.65 | 38 | 36 | 718 |
| 7 | Guntur | 506 | Coastal Andhra | 68,334 | 3,04,175 | 2,426.08 | 28.17 | 18 | 18 | 224 |
| 8 | Ananthapuramu | 502 | Rayalaseema | 62,978 | 2,61,566 | 10,239.42 | 6.15 | 31 | 32 | 506 |
| 9 | Kakinada | 746 | Coastal Andhra | 61,336 | 2,72,864 | 3,423.19 | 17.92 | 21 | 21 | 436 |
| 10 | West Godavari | 523 | Coastal Andhra | 59,628 | 3,00,836 | 2,150.25 | 27.73 | 20 | 20 | 319 |
| 11 | East Godavari | 505 | Coastal Andhra | 56,469 | 2,86,854 | 2,628.60 | 21.48 | 19 | 22 | 323 |
| 12 | YSR Kadapa | 504 | Rayalaseema | 55,429 | 2,50,373 | 10,262.02 | 5.40 | 36 | 40 | 802 |
| 13 | Sri Sathya Sai | 754 | Rayalaseema | 52,369 | 2,64,913 | 8,980.73 | 5.83 | 32 | 32 | 458 |
| 14 | Anakapalli | 744 | North Andhra | 51,500 | 2,77,571 | 4,040.56 | 12.75 | 24 | 24 | 740 |
| 15 | Prakasam | 517 | Coastal Andhra | 50,942 | 2,07,240 | 14,301.77 | 3.56 | 38 | 49 | 1,030 |
| 16 | Kurnool | 511 | Rayalaseema | 47,362 | 1,94,061 | 7,924.12 | 5.98 | 26 | 27 | 472 |
| 17 | Chittoor | 503 | Rayalaseema | 45,071 | 2,23,980 | 6,755.73 | 6.67 | 31 | 28 | 767 |
| 18 | Palnadu | 751 | Coastal Andhra | 42,836 | 1,95,282 | 7,319.97 | 5.85 | 28 | 28 | 364 |
| 19 | Dr. B.R. Ambedkar Konaseema | 747 | Coastal Andhra | 42,194 | 2,28,458 | 2,254.65 | 18.71 | 22 | 19 | 283 |
| 20 | Bapatla | 750 | Coastal Andhra | 41,344 | 2,42,502 | 3,902.52 | 10.59 | 25 | 20 | 211 |
| 21 | Nandyal | 755 | Rayalaseema | 38,734 | 2,02,343 | 9,785.86 | 3.96 | 29 | 30 | 457 |
| 22 | Srikakulam | 519 | North Andhra | 37,441 | 1,59,029 | 4,477.69 | 8.36 | 30 | 30 | 1,472 |
| 23 | Annamayya | 753 | Rayalaseema | 36,613 | 2,00,783 | 8,970.65 | 4.08 | 30 | 25 | 362 |
| 24 | Vizianagaram | 521 | North Andhra | 35,652 | 1,71,869 | 3,885.16 | 9.18 | 27 | 28 | 983 |
| 25 | Alluri Sitharama Raju | 745 | North Andhra | 17,044 | 1,66,302 | 12,731.08 | 1.34 | 22 | 23 | 3,311 |
| 26 | Parvathipuram Manyam | 743 | North Andhra | 16,006 | 1,61,004 | 3,645.00 | 4.39 | 15 | 15 | 967 |

---

## 3. Historical 13-District Livestock Intelligence & Non-Fabrication Verification

In accordance with strict anti-fabrication governance, Chapter 7 preserves the exact **20th Livestock Census (2019)** across the **13 pre-2022 districts** (`33,968,690` total major livestock) and computes exact spherical geodesic densities directly from `ch6/data/raw/datta07_ap_13_districts.geojson`:

- **State Historical Species CAGRs (2007–2019):** Sheep `+3.13%`, Goat `+1.14%`, Cattle `-1.43%`, Buffalo `-2.31%` — documenting a structural shift toward small ruminants across semi-arid districts.
- **Top 5 Historical 13-District Livestock Densities (2019 Verified):**
  1. **Ananthapuramu:** `65,93,318` head across `19,198.57 km²` → **`343.4` head/km²** (Small-Ruminant Sheep Belt, LQ `1.44`).
  2. **Srikakulam:** `16,95,018` head across `5,884.32 km²` → **`288.1` head/km²** (Cattle Dairy Belt, LQ `2.49`).
  3. **Vizianagaram:** `14,38,388` head across `6,199.66 km²` → **`232.0` head/km²** (Cattle Dairy Belt, LQ `2.52`).
  4. **Chittoor:** `32,68,467` head across `15,060.15 km²` → **`217.0` head/km²** (Cattle Dairy Belt, LQ `2.15`).
  5. **SPSR Nellore:** `26,78,319` head across `13,268.28 km²` → **`201.9` head/km²** (Buffalo Dairy Belt, LQ `1.52`).
- **26-District Livestock Rule:** All 26 current districts carry `actual2019Count: null` (`UNAVAILABLE_OFFICIAL_DATA`) alongside non-fabricated parent-13 maximum upper-bound envelopes until official mandal-level 2019 microdata or 21st Livestock Census (2024–25) tables are published.

---

## 4. Explicit Unacquired District Data Gaps

Every `District26Profile` marks the following fields as `null` (`UNAVAILABLE_OFFICIAL_DATA`):
1. District-level sectoral GVA split (Agriculture / Industry / Services GVA in ₹ Cr — currently available only at state level via 2024–25 FAE).
2. District-level audited CFMS revenue, capital expenditure, and welfare/scheme disbursements.
3. 26-district 2019 or 21st Census livestock actuals.
4. District-level MoRTH road density, maritime port throughput by district, PLFS LFPR, UDISE+ secondary GER, and NFHS-5 IMR.
