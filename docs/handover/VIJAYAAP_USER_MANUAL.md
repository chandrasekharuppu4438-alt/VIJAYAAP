# VIJAYAAP — Client User Manual

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Audience:** Policymakers, District Collectors, Economists, Researchers, Investors & Analysts  
**Coverage:** All 26 Andhra Pradesh Districts · 12 Primary Workspaces · Phases 12–19 Strategic Studios

---

## 1. Accessing & Signing Into VIJAYAAP

1. Open the VIJAYAAP web application URL in a modern desktop, tablet, or mobile browser (Chrome, Edge, Safari, or Firefox).
2. **Immediate Read-Only Access:** All 12 analytical workspaces, charts, GIS map, ML Lab, AI Research, and PDF/Excel/CSV exports work immediately without signing in.
3. **Signing In (Optional for Cloud Saves & Admin Tools):**
   - Click **Sign In** in the top-right header bar and complete Google Sign-In.
   - Once signed in with a verified email, your saved **2047 Digital Twin Scenarios** and **Risk Reviews** sync automatically to your personal Cloud Firestore workspace.
   - Click your profile badge in the header to view your role (`Analyst`, `Researcher`, or `Admin`) or sign out.

---

## 2. Navigation, District Switching & Controls

- **Workspace Sidebar (Left Panel):** Switch between all **12 primary workspaces**. On tablet/mobile screens (`< 1024px`), tap the menu icon in the top-left corner to open the slide-over sidebar.
- **District Selector:**
  - *Desktop:* Use the **Active District** dropdown in the top header bar.
  - *Mobile:* Open the slide-over sidebar and use the **Mobile District Switcher** at the top of the drawer.
- **Command Palette (`⌘K` / `Ctrl+K`):** Press `⌘K` (macOS) or `Ctrl+K` (Windows/Linux) to jump instantly to any of the 26 districts, any workspace, or export actions.
- **Light / Dark Theme & Boardroom Presentation Mode:** Toggle dark mode or click **Presentation Mode** in the top bar to hide navigation chrome for executive projection screens.

---

## 3. Step-by-Step Guide to All 12 Workspaces

### 1. Executive Power BI Dashboard
- **Filter Data:** Use the top slicers to switch **Macro-Region** (`All`, `North Andhra`, `Coastal Andhra`, `Rayalaseema`), **Price Basis** (`Current Prices` vs `Constant 2011–12 Prices`), and **Time Horizon** (`2024–25 Baseline`, `5-Yr Trend`, `2034 Projected`).
- **Read the KPIs & Domain Strip:** Review statewide/regional GDDP, population-weighted Per Capita Income, Real Growth, DEI Score, plus the 4-column **Domain Intelligence Strip** (Infrastructure, Human Capital, Investment & Diversification, Fiscal & Risk Posture).
- **Test DEI Policy Weights:** Adjust the 6 Development Efficiency Index sliders (Economic Output, Agriculture, Industrial, Human Development, Infrastructure, Market Access) to watch district rankings recalculate live.
- **Inspect Data Sources:** Click **Data Provenance** to expand the 8-source registry and verify the 3 datasets explicitly marked as pending external official release.
- **Sort & Export Matrix:** Click any column header in the 26-district table to sort, then click **Export CSV** or **Excel Workbook (.xlsx)**.

### 2. District Comparator
- Select **2 to 4 districts** to compare side-by-side across GDDP, Per Capita Income, sectoral GVA shares (Agriculture / Industry / Services), diversification index (HHI), port/rail access, and risk scores.

### 3. GIS & Spatial Map
- Explore the interactive **Leaflet (`EPSG:4326`)** map plotting all 26 district centroids and **9 major AP ports, airports, and SEZs**.
- Adjust geodesic **Haversine buffer radius (km)** to inspect spatial catchments and review **Global Moran's I** spatial autocorrelation.
- Switch between **Geographic Map** and **Schematic Contiguity View**, or click **Upload Official GeoJSON** to overlay verified SOI/APSAC boundaries in your browser session.

### 4. Livestock & Crosswalk
- Review official **2007 vs 2019 Cattle & Buffalo Census** figures strictly preserved at the **original 13-district geography** (VIJAYAAP intentionally does not fabricate 26-district splits).
- Inspect the **13-to-26 Reorganisation Crosswalk** table showing exact parent-to-child district mappings and mandal counts.

### 5. 2047 Digital Twin & Forecasting
- Adjust **What-If Policy Levers** (Industrial Boost, Agri Productivity, Infrastructure Connectivity, Population Growth) or choose a preset (`Baseline`, `Optimistic`, `Constrained`) to project **2019–2047 GDDP and Per Capita Income** trajectories with prediction intervals.
- Inspect the **Holt Damped-Trend ETS Walk-Forward Backtest** panel showing empirical MAPE/MAE accuracy and 5-year point/interval forecasts.
- Signed-in users can click **Save Scenario** to store and compare custom snapshots in Firestore.

### 6. Investment & Monte Carlo Studio
- Inspect the **8-Sector Investment Opportunity Score** matrix for the selected district.
- Enter project Capex, debt/equity mix, revenue, and operating assumptions to calculate Unlevered FCFF **NPV**, **Project IRR**, **Payback Period**, and after-tax **DSCR**.
- Review the seeded **1,000-trial Monte Carlo NPV Distribution** histogram and **±15% Tornado Sensitivity** chart to identify top value drivers.

### 7. ML Lab, SHAP, Spatial GCN & Risk Desk
- **Classification Tab:** Compare Stratified K-Fold Random Forest and Softmax GBDT accuracy and confusion matrices.
- **Clustering Tab:** Inspect exact Jacobi PCA 2D clusters (`K-Means++`) with Silhouette and Davies-Bouldin quality metrics.
- **SHAP Explainability Tab:** View 48-permutation Game-Theoretic SHAP feature contributions explaining *why* a district ranks where it does.
- **Anomalies & Spatial GCN Tab:** Review Isolation Forest risk anomalies, 2-Layer Spatial GCN vs Non-Spatial MLP benchmarks, and submit cloud-synced **Risk Reviews**.

### 8. Policy Intelligence, Hybrid RAG & AI Research
- **Streaming AI Assistant:** Type any Andhra Pradesh economic, district, GIS, investment, or policy question (supports English and bilingual Telugu-English). Watch live deterministic tool traces (`query_district_analytics`, `compute_gis_catchment`, `run_investment_dcf`, etc.), clickable source excerpts, and the **Grounding Verification Badge** (`X/X figures matched`).
- **Offline Continuity:** If live Gemini synthesis is ever unavailable, VIJAYAAP automatically returns a structured deterministic Hybrid RAG brief.
- **Corpus Search & Report Studio:** Search policies/districts directly or generate structured Markdown executive reports.

### 9. Capex Optimizer (Phase 8)
- Enter a state capital budget (₹ Cr) and regional equity weight (`0–1`) to compute optimal 26-district capital allocations under minimum/maximum share constraints.

### 10. Shock Stress Tester (Phase 9)
- Simulate **Bay of Bengal Cyclone**, **Rayalaseema Drought**, **Export Freight Shock**, or custom shocks to evaluate district-level GDDP loss and recovery trajectories.

### 11. Policy Incentive ROI Lab (Phase 11)
- Evaluate fiscal payback, capex leverage, and direct/indirect employment multipliers across Andhra Pradesh industrial incentive schemes.

### 12. Enterprise BI, Exports & Strategic Studios (Phases 6 & 12–19)
- **Exports & Power BI:** Generate **District Brief PDFs**, **4-Page Cabinet Economic Dossiers**, **5-Sheet Excel Workbooks**, **Power BI Star Schema CSV/JSON feeds**, and **Power Query `.m` templates**, or monitor server-authoritative **Async Compute Jobs** in real time.
- **Phases 12–19 Strategic Studios:** Access specialized simulators for **Swarna Andhra Vision 2047**, **Investment Portfolio Frontier**, **Multimodal Logistics & Ports**, **Livestock & Dairy Value Chain**, **State Fiscal Sustainability**, **Clean Energy & Grid Transition**, **Workforce & Skills Dividend**, and **Water & Irrigation Resilience**.

---

## 4. Generating PDF, Excel & CSV Reports

| Export Format | Where to Trigger | Output Filename Pattern | Included Governance Metadata |
| :--- | :--- | :--- | :--- |
| **District Brief (PDF)** | Executive Dashboard / BI & Exports | `vijayaap-district-brief-<district>.pdf` | UTC timestamp, SHA-256 hash, `2024–25` reporting period, units, and 3 external data limitations |
| **Cabinet Dossier (4-Page PDF)** | BI & Exports / Capex & Stress Labs | `vijayaap-cabinet-dossier-<strategy>-<shock>.pdf` | Statewide macro, Capex + Stress results, spotlight district, UTC/SHA-256 & limitations on every page footer |
| **Executive Workbook (5-Sheet `.xlsx`)** | Executive Dashboard / BI & Exports | `vijayaap-executive-workbook-<region>.xlsx` | 5 styled sheets including `Executive_Summary` limitations row and `Governance_Provenance` registry |
| **Executive District Matrix (`.csv`)** | Executive Dashboard table toolbar | `vijayaap-districts-<region>-<basis>.csv` | Formula-injection safe cells + `Reporting_Period`, `Provenance`, and `External_Limitations` columns |
| **Power BI Star Schema (`.csv` / `.m`)** | Executive Dashboard BI panel / BI & Exports | `vijayaap-bi-<table>.csv`, `vijayaap-powerbi-connector.m` | Formula-safe CSV with `X-Dataset-SHA256`, `X-VIJAYAAP-Provenance`, and `X-VIJAYAAP-Limitations` headers |
