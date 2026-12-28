# VIJAYAAP — Chapter 7 Investment Prioritization Framework Report

**Release:** `VIJAYAAP-Chapter-7-Enhancement-1.0`  
**Engine Module:** `ch7/engines/investmentPrioritizationEngine.ts`  
**Methodology Classification:** `HEURISTIC_DECISION_SUPPORT_INDEX_NOT_OFFICIAL_GOVT_RANKING`

> **Mandatory Disclosure:** All District Investment Priority Indices, Sector Opportunity Indices, and 26×7 Matrix scores presented in this report are **transparent heuristic decision-support aids** derived from verified Chapter 6 inputs and explicit structural proxies. They are **NOT** official Government of Andhra Pradesh rankings, credit ratings, or guaranteed return estimates.

---

## 1. Transparent 10-Factor Scoring Methodology (Weights Sum to 100%)

| # | Criterion | Weight | Normalization & Computation Basis | Input Classification |
|---:|---|---:|---|---|
| 1 | Economic Growth Potential | 14% | Min-Max scaled verified DES FY 2023–24 GDDP scale + state 2024–25 FAE real growth anchor | `VERIFIED_OFFICIAL_INPUT` |
| 2 | Current Sector / Output Contribution | 12% | Min-Max scaled verified DES FY 2023–24 state GDDP share (%) & 2024–25 FAE sectoral GVA share | `VERIFIED_OFFICIAL_INPUT` |
| 3 | Infrastructure Readiness | 12% | Log-normalized verified GIS economic density (₹ Cr/km²) & LGD settlement reach | `VERIFIED_OFFICIAL_INPUT` |
| 4 | Employment Potential | 10% | Implied DES population base + explicit sectoral labour-intensity proxy (PLFS pending) | `STATE_BENCHMARK_PROXY` |
| 5 | Resource Availability | 10% | Verified geodesic land area, LGD rural settlement footprint & parent-13 DAHD livestock envelope | `VERIFIED_OFFICIAL_INPUT` |
| 6 | Market Access & Purchasing Power | 10% | Min-Max scaled verified DES FY 2023–24 Per Capita GDP (₹) & regional density | `VERIFIED_OFFICIAL_INPUT` |
| 7 | District Development Gap (Catch-Up Need) | 10% | Inverse PCI gap vs AP state average (awards catalytic weight to lagging districts) | `VERIFIED_OFFICIAL_INPUT` |
| 8 | Capital Absorption & Efficiency | 8% | Structural capital intensity suitability relative to district GDDP scale | `HEURISTIC_STRUCTURAL_SCORE` |
| 9 | Risk-Adjusted Resilience | 7% | State FRBM/capex execution baseline adjusted for spatial concentration & terrain exposure | `STATE_BENCHMARK_PROXY` |
| 10 | Official Data Reliability | 7% | Transparent penalty reflecting ratio of verified official inputs vs pending external datasets | `VERIFIED_OFFICIAL_INPUT` |
| **Total** | **10 Criteria** | **100%** | **Full per-criterion explainability emitted on every district & matrix cell** | **Mixed (Audited)** |

---

## 2. Heuristic District Investment Priority Rankings (All 26 Districts)

| Rank | District | Region | Priority Index (/100) | Risk-Adjusted (/100) | Data Reliability (/100) | Strategic Priority Band |
|---:|---|---|---:|---:|---:|---|
| 1 | Visakhapatnam | North Andhra | 72.9 | 67.4 | 76 | Tier 1: Immediate Anchor |
| 2 | NTR | Coastal Andhra | 61.2 | 57.2 | 72 | Tier 1: Immediate Anchor |
| 3 | Tirupati | Rayalaseema | 58.1 | 53.9 | 66 | Tier 2: High Growth |
| 4 | Krishna | Coastal Andhra | 56.3 | 52.6 | 76 | Tier 2: High Growth |
| 5 | Guntur | Coastal Andhra | 55.8 | 52.2 | 76 | Tier 2: High Growth |
| 6 | Sri Potti Sriramulu Nellore | Coastal Andhra | 54.8 | 49.9 | 70 | Tier 2: High Growth |
| 7 | Eluru | Coastal Andhra | 53.8 | 50.3 | 66 | Tier 2: High Growth |
| 8 | Kakinada | Coastal Andhra | 52.5 | 49.1 | 72 | Tier 2: High Growth |
| 9 | West Godavari | Coastal Andhra | 52.1 | 48.7 | 76 | Tier 2: High Growth |
| 10 | Ananthapuramu | Rayalaseema | 51.3 | 46.3 | 76 | Tier 2: High Growth |
| 11 | East Godavari | Coastal Andhra | 49.7 | 46.5 | 70 | Tier 3: Targeted Transition |
| 12 | Prakasam | Coastal Andhra | 48.5 | 44.1 | 76 | Tier 3: Targeted Transition |
| 13 | YSR Kadapa | Rayalaseema | 48.0 | 43.3 | 76 | Tier 3: Targeted Transition |
| 14 | Anakapalli | North Andhra | 46.8 | 43.8 | 72 | Tier 3: Targeted Transition |
| 15 | Kurnool | Rayalaseema | 46.1 | 41.6 | 76 | Tier 3: Targeted Transition |
| 16 | Sri Sathya Sai | Rayalaseema | 44.9 | 40.5 | 72 | Tier 3: Targeted Transition |
| 17 | Srikakulam | North Andhra | 44.5 | 40.5 | 76 | Tier 3: Targeted Transition |
| 18 | Dr. B.R. Ambedkar Konaseema | Coastal Andhra | 43.6 | 39.7 | 72 | Tier 3: Targeted Transition |
| 19 | Chittoor | Rayalaseema | 43.4 | 39.2 | 76 | Tier 3: Targeted Transition |
| 20 | Palnadu | Coastal Andhra | 43.0 | 39.1 | 72 | Tier 3: Targeted Transition |
| 21 | Vizianagaram | North Andhra | 41.7 | 37.9 | 70 | Tier 4: Catch-Up Catalytic |
| 22 | Bapatla | Coastal Andhra | 40.5 | 36.9 | 66 | Tier 4: Catch-Up Catalytic |
| 23 | Nandyal | Rayalaseema | 39.7 | 35.8 | 72 | Tier 4: Catch-Up Catalytic |
| 24 | Annamayya | Rayalaseema | 37.7 | 34.0 | 66 | Tier 4: Catch-Up Catalytic |
| 25 | Alluri Sitharama Raju | North Andhra | 28.5 | 25.5 | 66 | Tier 4: Catch-Up Catalytic |
| 26 | Parvathipuram Manyam | North Andhra | 26.6 | 24.2 | 66 | Tier 4: Catch-Up Catalytic |

---

## 3. Seven Priority Sectors (Heuristic Sector Opportunity Index)

The engine evaluates **7 core sectors** across all **26 districts** (`182` district-sector matrix cells), each carrying composite score, risk-adjusted score, data reliability score, and written rationale:

| Rank | Sector | Heuristic Opportunity Index (/100) | Indicative Direct Jobs / ₹ Cr | Data Reliability (/100) |
|---:|---|---:|---:|---:|
| 1 | Agriculture, Dairy & Allied Value Chains | 79.9 | 42 | 76 |
| 2 | Services, IT/ITeS & Urban Trade | 77.2 | 34 | 66 |
| 3 | Rural Economy, Handicrafts & MSMEs | 75.3 | 55 | 64 |
| 4 | Health, Education & Social Infrastructure | 75.1 | 38 | 64 |
| 5 | Industrial & Manufacturing Clusters | 72.3 | 22 | 58 |
| 6 | Ports, Logistics & Core Infrastructure | 70.9 | 16 | 62 |
| 7 | Renewable Energy & Green Economy | 69.2 | 14 | 54 |

---

## 4. Five Spatial Priority Investment Corridors

| # | Priority Corridor | Districts Included | Combined GDDP (₹ Cr) | State GDDP Share | Area (km²) | Density (₹ Cr/km²) | Weighted PCI (₹) |
|---:|---|---|---:|---:|---:|---:|---:|
| 1 | **Capital & Delta Logistics Belt** | NTR, Krishna, Guntur, Eluru, West Godavari | 3,64,807 | 25.65% | 18,440.8 | 19.78 | 3,43,089 |
| 2 | **VCIC North Coastal Industrial & Maritime Corridor** | Visakhapatnam, Anakapalli, Kakinada, East Godavari | 2,84,164 | 19.98% | 11,087.2 | 25.63 | 3,47,516 |
| 3 | **Rayalaseema Renewable & Agro-Livestock Belt** | Ananthapuramu, Sri Sathya Sai, YSR Kadapa, Kurnool, Nandyal | 2,56,872 | 18.06% | 47,192.2 | 5.44 | 2,34,501 |
| 4 | **CBIC South Electronics, Aerospace & Port Corridor** | Tirupati, SPSR Nellore, Chittoor | 1,96,181 | 13.80% | 25,679.8 | 7.64 | 2,79,261 |
| 5 | **North Andhra Catch-Up Catalytic Zone** | Srikakulam, Vizianagaram, Parvathipuram Manyam, Alluri Sitharama Raju | 1,06,143 | 7.46% | 24,738.9 | 4.29 | 1,64,639 |

---

## 5. Pending Departmental Inputs Required to Upgrade Heuristic Proxies

To replace heuristic proxies in Criteria #3, #8, #9, and #10 with audited institutional inputs, the next data-acquisition phase should ingest: (a) **DPIIT Industrial Entrepreneur Memoranda (IEM)** district filings, (b) **RBI District Credit-Deposit (CD) Ratios**, (c) **APIIC Industrial Land Bank** parcel availability, (d) **DES District Sectoral GVA**, and (e) **PLFS District Labour Force Participation**.
