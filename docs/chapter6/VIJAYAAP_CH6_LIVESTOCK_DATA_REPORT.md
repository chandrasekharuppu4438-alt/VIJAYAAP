# VIJAYAAP — Chapter 6 Official Livestock Census & Harmonization Report

- **Document ID**: `VIJAYAAP-CH6-LDR-003`
- **Snapshot Version**: `v6.0.0`
- **Authoritative Source**: Department of Animal Husbandry and Dairying (DAHD), Ministry of Fisheries, Animal Husbandry & Dairying, Government of India / Press Information Bureau (PIB)
- **Strict Scientific Policy**: Historical 13-district census observations are preserved verbatim. **Proportional disaggregation of 13-district totals into fabricated 26-district observations is strictly prohibited.**

---

## 1. Verified State-Level Livestock Trajectory (2007, 2012, 2019)

Post-bifurcation comparable Andhra Pradesh totals across the **18th (2007)**, **19th (2012)**, and **20th (2019)** Livestock Censuses (`ch6/data/cleaned/livestock_state_series_2007_2019.json`):

| Species | 18th Census (2007, Millions) | 19th Census (2012, Millions) | 20th Census (2019, Exact Headcount) | 2019 (Millions) | 12-Year CAGR (2007–2019) | Structural Direction |
| :--- | ---: | ---: | ---: | ---: | ---: | :--- |
| **Cattle** | 5.47 | 4.72 | **4,600,087** | 4.60 | **-1.43%** | Moderate decline; shift toward higher-yield crossbred dairy herds |
| **Buffalo** | 8.23 | 6.46 | **6,219,499** | 6.22 | **-2.31%** | Steady contraction concentrated in deltaic canal belts |
| **Sheep** | 12.18 | 13.56 | **17,626,971** | 17.63 | **+3.13%** | Rapid expansion; AP ranks among India's largest sheep-rearing states |
| **Goat** | 4.82 | 4.50 | **5,522,133** | 5.52 | **+1.14%** | Post-2012 rebound across semi-arid and tribal pastoral districts |
| **Total (4 Major Species)** | **30.70** | **29.24** | **33,968,690** | **33.97** | **+0.85%** | Small ruminants now represent **68.15%** of AP's major livestock |

---

## 2. Exact 20th Livestock Census (2019) — 13 Original Districts (Single-Animal Reconciliation)

Every district record in `ch6/data/cleaned/livestock_13_districts_2019.json` was schema-validated with Zod and programmatically reconciled against official PIB/DAHD Andhra Pradesh state totals (**100.000% exact single-animal match across all four species**):

| Original District (LGD Code) | Region | Cattle (2019) | Buffalo (2019) | Sheep (2019) | Goat (2019) | Total Major Livestock | State Share % | Dominant Species Profile (Location Quotient) |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: | :--- |
| Srikakulam (`519`) | North Andhra | 571,943 | 48,481 | 738,910 | 335,684 | 1,695,018 | 4.99% | Cattle Dairy Belt (`LQ 2.49`) |
| Vizianagaram (`521`) | North Andhra | 490,989 | 135,858 | 540,336 | 271,205 | 1,438,388 | 4.23% | Cattle Dairy Belt (`LQ 2.52`) |
| Visakhapatnam (`520`) | North Andhra | 648,743 | 318,846 | 371,430 | 435,620 | 1,774,639 | 5.22% | Cattle Dairy Belt (`LQ 2.70`) |
| East Godavari (`505`) | Coastal Andhra | 396,021 | 585,246 | 316,480 | 318,696 | 1,616,443 | 4.76% | Buffalo Dairy Belt (`LQ 1.98`) |
| West Godavari (`523`) | Coastal Andhra | 201,102 | 627,909 | 478,551 | 207,067 | 1,514,629 | 4.46% | Buffalo Dairy Belt (`LQ 2.26`) |
| Krishna (`510`) | Coastal Andhra | 78,846 | 669,773 | 593,007 | 196,986 | 1,538,612 | 4.53% | Buffalo Dairy Belt (`LQ 2.38`) |
| Guntur (`506`) | Coastal Andhra | 95,927 | 882,347 | 704,863 | 196,153 | 1,879,290 | 5.53% | Buffalo Dairy Belt (`LQ 2.56`) |
| Prakasam (`517`) | Coastal Andhra | 68,309 | 926,651 | 2,033,479 | 498,472 | 3,526,911 | 10.38% | Buffalo Dairy Belt (`LQ 1.43`) |
| SPSR Nellore (`515`) | Coastal Andhra | 107,858 | 745,829 | 1,370,812 | 453,820 | 2,678,319 | 7.88% | Buffalo Dairy Belt (`LQ 1.52`) |
| Y.S.R. Kadapa (`504`) | Rayalaseema | 137,099 | 486,581 | 1,869,861 | 578,607 | 3,072,148 | 9.04% | Small-Ruminant Sheep Belt (`LQ 1.17`) |
| Kurnool (`511`) | Rayalaseema | 356,122 | 419,855 | 1,985,957 | 610,574 | 3,372,508 | 9.93% | Small-Ruminant Sheep Belt (`LQ 1.13`) |
| Ananthapuramu (`502`) | Rayalaseema | 497,102 | 285,443 | 4,926,587 | 884,186 | **6,593,318** | **19.41%** | Small-Ruminant Sheep Belt (`LQ 1.44`) |
| Chittoor (`503`) | Rayalaseema | **950,026** | 86,680 | 1,696,698 | 535,063 | 3,268,467 | 9.62% | Cattle Dairy Belt (`LQ 2.15`) |
| **13-District Computed Sum** | **All AP** | **4,600,087** | **6,219,499** | **17,626,971** | **5,522,133** | **33,968,690** | **100.00%** | — |
| **Official PIB / DAHD Total** | **All AP** | **4,600,087** | **6,219,499** | **17,626,971** | **5,522,133** | **33,968,690** | **100.00%** | **EXACT MATCH (Diff = 0)** |

### Key Analytical Findings
- **Three Distinct Agro-Pastoral Belts**:
  1. **Cattle Dairy Belt**: Chittoor (`950,026` cattle, `20.65%` of AP cattle) and North Andhra (`Visakhapatnam 648,743`, `Srikakulam 571,943`, `Vizianagaram 490,989` — together `37.21%` of AP cattle).
  2. **Coastal Buffalo Dairy Belt**: Prakasam (`926,651`), Guntur (`882,347`), SPSR Nellore (`745,829`), Krishna (`669,773`), West Godavari (`627,909`), and East Godavari (`585,246`) account for **71.35%** of all buffaloes in Andhra Pradesh.
  3. **Rayalaseema Small-Ruminant Corridor**: Ananthapuramu alone holds **4,926,587 sheep** (`27.95%` of state sheep) and **884,186 goats**, making it the single largest livestock hub (`6.59M` animals, `19.41%` of AP's total).

---

## 3. Investigation of Mandal-Level Records & 26-District Harmonization Methodology

### Can Authentic 26-District Historical Livestock Comparisons Be Built Today?
**Finding: Not yet from unauthenticated open government portals.**
- Although DAHD conducted the 20th Livestock Census (2019) digitally via tablets using LGD codes down to village and ward levels, **official open publications on `dahd.gov.in` and `pib.gov.in` expose only State and 13-district aggregates**.
- Village/block/mandal microdata are held behind formal DAHD/State Directorate of Animal Husbandry requests or commercial/licensed secondary aggregators (e.g., Dataful).
- Complete 13-district breakdowns for the **18th (2007)** and **19th (2012)** Censuses (post-subtraction of the 10 Telangana districts bifurcated in June 2014) similarly require direct ingestion of official DAHD PDF/XLSX state volumes; partial 2012 district figures (e.g., Chittoor `881,488`, Srikakulam `467,195`, Anantapur `384,070`, Prakasam `39,150` cattle) confirm the directional trend but are not a complete 13-district matrix.

### Chapter 6 Non-Fabrication Implementation (`ch6/data/derived/livestock_26_district_harmonization.json`)
1. **All 26 successor district fields** (`cattle2019Actual`, `buffalo2019Actual`, `sheep2019Actual`, `goat2019Actual`) are explicitly set to **`null`** with `harmonizationStatus: "UNAVAILABLE_PENDING_MANDAL_MICRODATA"` and `proportionalAllocationProhibited: true`.
2. **Crosswalk Multiplicity Disclosed**: **9 of 26** successor districts (`Parvathipuram Manyam`, `Vizianagaram`, `Alluri Sitharama Raju`, `East Godavari`, `Eluru`, `Bapatla`, `SPSR Nellore`, `Annamayya`, `Tirupati`) merge mandals from **two original districts** (`MULTI_PARENT_REORGANISATION`), while urban districts like `Visakhapatnam` (11 urban mandals) vs rural `Anakapalli` (24 mandals) have vastly different livestock densities per km²—making area- or mandal-share disaggregation scientifically invalid.
3. **Ready for Zero-Distortion Bottom-Up Aggregation**: Because `ch6/data/derived/mandal_crosswalk_lgd.json` already maps **677 of 678** pre-2022 LGD mandals to their exact 26 successor districts via `mandalLgdCode`, uploading an official DAHD mandal-level 2019 CSV will automatically produce authentic, exact 26-district totals without code redesign.
4. **Comparison Note vs Frozen Chapters 1–5 Baseline**: The frozen `v1.0-rc` app retains its explicitly labeled `ILLUSTRATIVE_BASELINE` 13-district cattle/buffalo table untouched; Chapter 6 provides the reconciled official DAHD 2019 counts including sheep and goats inside `/ch6/`.
