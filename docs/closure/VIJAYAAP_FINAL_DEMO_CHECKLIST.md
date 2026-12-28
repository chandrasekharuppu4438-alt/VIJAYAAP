# VIJAYAAP — Final 20-Minute Client Demonstration Checklist & Script

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform (`v1.0-rc`)  
**Scheduled Demonstration:** 28 December 2026  
**Duration:** 20 Minutes (10 Structured Segments + Executive Q&A)

> **Critical Demo Rule — Honesty & Auth Guardrail:**  
> **Do NOT demonstrate unvalidated authenticated Firestore write flows (live Google Sign-In, saving cloud scenarios, or Admin override writes) as working unless the project owner has completed live Firebase validation beforehand.** Demonstrate all read-only analytical workspaces, ML/XAI, live AI research, GIS, simulators, and PDF/Excel/CSV exports — all of which are fully verified and require zero sign-in.

---

## 1. Pre-Demo Checklist (15 Minutes Before Start)

- [ ] Confirm `GET /api/v1/ready` returns `200 OK` (`ready: true`, `districtsCount: 26`, `geminiConfigured: true`).
- [ ] Complete owner 4-viewport visual check (`1440×900`, `1280×800`, `768×1024`, `390×844`).
- [ ] Open preview URL in a clean Chrome/Edge window (`1440×900` or `1280×800`); close unrelated tabs.
- [ ] Confirm `All Regions`, `Current Prices`, and `2024–25 Baseline` are selected on **Executive Power BI**.
- [ ] Keep `VIJAYAAP_CLIENT_SIGN_OFF_FORM.md` ready for post-demo review.

---

## 2. 20-Minute Demonstration Sequence (Verified Project Data)

### 00:00 – 02:30 · Segment 1: Andhra Pradesh Executive Overview (`Executive Power BI`)
- Show 26-district headline KPIs (`2024–25` calibrated analytical baseline), switch **Price Basis** (`Current` vs `Constant 2011–12`), **Time Horizon** (`2024–25 Baseline` → `5-Yr Trend` → `2034 Projected`), and **Macro-Region** (`North Andhra`, `Coastal Andhra`, `Rayalaseema`).
- Highlight the 4-column **Domain Intelligence Strip** (noting *District fiscal actuals: pending official ingestion*).
- Expand the **Data Provenance Register** to proactively disclose all 8 registered sources (`DS-001`–`DS-008`) and the 3 pending official datasets.

### 02:30 – 04:30 · Segment 2: District Benchmarking & Convergence (`District Comparator` + `⌘K`)
- Press `⌘K` to select **Visakhapatnam** (Rank `#1/26`, DEI `84.4/100`, GDDP `₹1,28,400 Cr`, PCI `₹4,21,800`, Real Growth `9.8%`, Services `55.4%`, Industry `38.4%`, Agriculture `6.2%`).
- Compare **Visakhapatnam**, **Anakapalli** (Rank `#10/26`, GDDP `₹58,200 Cr`, DEI `66.2`), and **Alluri Sitharama Raju** (Rank `#26/26`, GDDP `₹17,150 Cr`, Agriculture `54.6%`, DEI `29.1`).

### 04:30 – 06:30 · Segment 3: Geospatial & Corridor Intelligence (`GIS & Spatial Map`)
- Show Leaflet (`EPSG:4326`) map with 26 district centroids, **9 real-coordinate AP ports/airports/SEZs**, adjustable Haversine geodesic distance buffers (km), and **Global Moran's I**.
- Point to the **Upload Official GeoJSON** control and transparently state that schematic polygons are shown until official SOI/APSAC polygons are ingested.

### 06:30 – 08:30 · Segment 4: Livestock Census & Boundary Crosswalk (`Livestock & Crosswalk`)
- Show 2007 vs 2019 Cattle & Buffalo census strictly preserved at the **original 13-district geography** (e.g., Visakhapatnam Original: Cattle `6,74,900` → `5,88,100`, `-12.9%`; Buffalo `4,92,300` → `4,28,700`, `-12.9%`).
- Display **`CW-03: Visakhapatnam`** (`46` historical mandals mapped to Visakhapatnam `11`, Anakapalli `24`, Alluri Sitharama Raju `11`) explaining non-disaggregation rigor.

### 08:30 – 10:30 · Segment 5: Investment Intelligence & Monte Carlo (`Investment & Monte Carlo`)
- Show the 8-sector **Investment Opportunity Score** matrix.
- Adjust Capex/tariff parameters to demonstrate live Unlevered FCFF **NPV**, **IRR**, **Payback**, after-tax **DSCR**, seeded **1,000-trial Monte Carlo** distribution, and **±15% Tornado** chart.

### 10:30 – 12:30 · Segment 6: Forecasting, ML & Explainability (`2047 Digital Twin` + `ML Lab`)
- Show **Holt Damped-Trend ETS** walk-forward backtests (MAPE/MAE + 80%/95% prediction bands) and conditional 2019–2047 trajectories.
- Open **ML Lab** to highlight Stratified K-Fold Random Forest/GBDT, Jacobi PCA clusters, **48-permutation Game-Theoretic SHAP** waterfall drivers, and Isolation Forest + 2-Layer Spatial GCN.

### 12:30 – 14:30 · Segment 7: Policy Optimization, Stress Testing & Strategic Studios (`Phases 8–19`)
- Run **Capex Optimizer** (regional equity slider), **Shock Stress Lab** (`Bay of Bengal Cyclone`), and **Policy Incentive ROI Lab**.
- Tour the **Phases 12–19 Strategic Studios** (Swarna Andhra 2047, Portfolio Frontier, Multimodal Logistics, Dairy Value Chain, State Fiscal Sustainability, Clean Energy Grid, Workforce Dividend, Water & Irrigation).

### 14:30 – 17:00 · Segment 8: Grounded Agentic AI Research (`Policy & AI Research`)
- Submit live query: *"What is Visakhapatnam GDDP, real growth rate, and DEI rank?"*
- Highlight live deterministic tool execution (`query_district_analytics`), clickable Hybrid RAG excerpts (`[DS-001]`, `[DS-007]`), the **`100%` numeric grounding badge**, and automatic disclosure of unavailable external datasets.

### 17:00 – 19:00 · Segment 9: Governed Exports & Power BI (`Enterprise BI & Exports`)
- Download live **District Brief PDF**, **4-Page Cabinet Dossier PDF**, **5-Sheet Excel Workbook (`.xlsx`)**, and **Executive CSV** (`vijayaap-*` filenames).
- Show embedded UTC timestamps, SHA-256 hashes, reporting period, external limitations footers/columns, and the **Power BI `.m` connector**.

### 19:00 – 20:00 · Segment 10: Governance, Auth Roadmap & Q&A
- Explain clearly that Firebase Google Sign-In & `firestore.rules` RBAC are preserved in code and scheduled for owner live validation before production Cloud Run launch.
- Walk through `VIJAYAAP_CLIENT_SIGN_OFF_FORM.md` and capture client feedback.
