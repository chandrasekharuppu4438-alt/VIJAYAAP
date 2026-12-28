# VIJAYAAP — Client Demonstration Presentation Script

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Demonstration Date:** 28 December 2026  
**Duration:** 15 Minutes (9 Structured Segments + Q&A)  
**Data Governance Standard:** All baseline indicators represent **2024–25 calibrated analytical baselines** (`DS-001` structure); livestock figures preserve the **13-district historical 2007 vs 2019 census**; forecasts, DCF models, and Vision 2047 trajectories are conditional analytical simulations. Three unavailable external official datasets are disclosed transparently during the briefing.

---

## Pre-Demo Setup (2 Minutes Before Audience Arrives)
1. Open the VIJAYAAP preview URL in a clean browser window (`1440×900` or `1280×800`).
2. Confirm **Executive Power BI** loads cleanly with `All Regions`, `Current Prices`, and `2024–25 Baseline` selected.
3. Optionally toggle **Boardroom Presentation Mode** when projecting full-screen charts.

---

## Segment 1 — Andhra Pradesh Economic Overview (2.0 min)
- **Workspace:** `Executive Power BI`
- **Live Actions:**
  1. Highlight the statewide 26-district headline KPIs (GDDP Current vs Constant `2011–12` prices, population-weighted Per Capita Income, Real Growth, Composite DEI).
  2. Toggle the **Time Horizon Slicer** (`2024–25 Baseline` → `5-Yr Trend` → `2034 Projected`) and **Macro-Region Slicer** (`North Andhra`, `Coastal Andhra`, `Rayalaseema`) to show instant cross-filtering.
  3. Point to the 4-column **Domain Intelligence Strip** (Infrastructure & Port/Rail Readiness, Human Capital, Investment & Diversification, Fiscal & Risk Posture).
  4. Click **Data Provenance** to open the 8-source register and proactively state the 3 pending official datasets (*SOI/APSAC polygons, 26-district livestock split, district fiscal actuals*).
- **Talking Point:** *"VIJAYAAP brings all 26 reorganized Andhra Pradesh districts into a single decision cockpit with transparent data governance—never fabricating official datasets that remain pending ingestion."*

## Segment 2 — District-Wise Analysis & Benchmarking (1.5 min)
- **Workspace:** `District Comparator` (and header District Switcher / `⌘K`)
- **Live Actions:**
  1. Press `⌘K` (or use the District Switcher) to jump to **Visakhapatnam** (Rank `#1/26`, DEI `84.4/100`, GDDP `₹1,28,400 Cr`, PCI `₹4,21,800`, Real Growth `9.8%`).
  2. Compare **Visakhapatnam**, **Anakapalli** (Rank `#10/26`, DEI `66.2/100`, GDDP `₹58,200 Cr`), and **Alluri Sitharama Raju** (Rank `#26/26`, DEI `29.1/100`, GDDP `₹17,150 Cr`) side-by-side to illustrate intra-regional convergence gaps across the former undivided Visakhapatnam corridor.

## Segment 3 — Sectoral & Geospatial Intelligence (1.5 min)
- **Workspace:** `Executive Power BI` (Regional Sector Structure chart) → `GIS & Spatial Map`
- **Live Actions:**
  1. Contrast Visakhapatnam's service/industrial profile (`55.4%` Services, `38.4%` Industry, `6.2%` Agriculture) against Alluri Sitharama Raju (`54.6%` Agriculture).
  2. Switch to **GIS & Spatial Map**: show all 26 district centroids, **9 real-coordinate AP ports/airports/SEZs**, geodesic Haversine distance buffers (km), and Global Moran's I spatial clustering.
  3. Point out the **Upload Official GeoJSON** control (*disclosing honestly that schematic polygons are shown until official SOI/APSAC polygons are uploaded*).

## Segment 4 — Livestock Analytics & Boundary Crosswalk (1.5 min)
- **Workspace:** `Livestock & Crosswalk`
- **Live Actions:**
  1. Show the 2007 vs 2019 Cattle & Buffalo census strictly preserved at the **original 13-district geography** (e.g., Visakhapatnam Original: Cattle `6,74,900` → `5,88,100`, `-12.9%`; Buffalo `4,92,300` → `4,28,700`, `-12.9%`).
  2. Show the **13-to-26 Reorganisation Crosswalk** (`CW-03`: Visakhapatnam Original 46 mandals → Visakhapatnam 11, Anakapalli 24, Alluri Sitharama Raju 11).
- **Talking Point:** *"Rather than artificially splitting official 13-district census counts across 26 districts, VIJAYAAP preserves statistical integrity with an auditable boundary crosswalk."*

## Segment 5 — Investment Opportunities & Monte Carlo Risk (1.5 min)
- **Workspace:** `Investment & Monte Carlo`
- **Live Actions:**
  1. Display the 8-sector **Investment Opportunity Score** matrix for the active district.
  2. Adjust project Capex / tariff levers to compute live Unlevered FCFF **NPV**, **IRR**, **Payback**, and after-tax **DSCR**.
  3. Highlight the seeded **1,000-trial Monte Carlo NPV Distribution** and **±15% Tornado Sensitivity** ranking.

## Segment 6 — Forecasting & Explainable ML (1.5 min)
- **Workspace:** `2047 Digital Twin` (Holt ETS panel) → `ML Lab, SHAP & Risk`
- **Live Actions:**
  1. Show **Holt Damped-Trend ETS** walk-forward backtest accuracy (MAPE/MAE) and 80%/95% empirical prediction intervals.
  2. Switch to **ML Lab**: briefly show Stratified K-Fold Random Forest / GBDT accuracy, exact Jacobi PCA clusters, and **48-permutation Game-Theoretic SHAP** waterfall drivers.

## Segment 7 — Vision 2047 Scenarios & Strategic Studios (2.0 min)
- **Workspace:** `2047 Digital Twin` → `Capex Optimizer` / `Shock Stress Lab` / `Strategic Studios (Phases 12–19)`
- **Live Actions:**
  1. Move Industrial & Infrastructure boost sliders in the **2047 Digital Twin** to project conditional 2019–2047 GDDP & PCI trajectories.
  2. Show **Capex Optimizer** (allocating a state budget under regional equity constraints) and **Shock Stress Lab** (simulating a Bay of Bengal Cyclone or Rayalaseema Drought).
  3. Briefly preview the **Phases 12–19 Strategic Studios** (Swarna Andhra 2047, Portfolio Frontier, Multimodal Logistics, Dairy Value Chain, State Fiscal Sustainability—*noting district fiscal actuals remain pending*—Clean Energy Grid, Workforce Dividend, and Water & Irrigation).

## Segment 8 — Live Agentic AI Research Assistant (2.0 min)
- **Workspace:** `Policy & AI Research`
- **Live Actions:**
  1. Ask a live question: *"What is Visakhapatnam GDDP, real growth rate, and DEI rank?"*
  2. Point out three enterprise safeguards in real time:
     - Live deterministic tool invocation (`query_district_analytics`).
     - Clickable Hybrid BM25 + Semantic RAG source citations (`[DS-001]`, `[DS-007]`).
     - Post-generation **Grounding Verification Badge** (`100%` of analytical figures verified against retrieved records) plus automatic disclosure of unavailable external datasets.

## Segment 9 — Executive Report Exports & Power BI Integration (1.5 min)
- **Workspace:** `Enterprise BI & Exports` (or `Executive Power BI` toolbar)
- **Live Actions:**
  1. Download a live **District Brief PDF** (`vijayaap-district-brief-visakhapatnam.pdf`), **4-Page Cabinet Dossier PDF**, **5-Sheet Excel Workbook** (`.xlsx`), and **Executive CSV**.
  2. Point out the embedded VIJAYAAP branding, UTC timestamp, SHA-256 dataset hash, `2024–25` reporting period, and explicit external limitations disclosure on every export, plus the ready-to-paste **Power BI `.m` connector**.

---

## Closing Q&A Guardrails
- **If asked about live user login / role permissions:** Explain that VIJAYAAP preserves its hardened Firebase Authentication & Firestore RBAC rules (`firestore.rules`), with live staging Google Sign-In validation scheduled as the owner's final pre-launch sign-off step.
- **If asked about official district fiscal actuals or SOI/APSAC boundaries:** Highlight the built-in **Official GeoJSON Uploader** and **SHA-256 Official CSV Importer** ready to ingest verified government releases immediately upon receipt.
