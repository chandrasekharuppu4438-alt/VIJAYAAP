# VIJAYAAP — User Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Audience:** Government Executives, Policy Planners, District Collectors, Economists, Investors, and Platform Administrators  
**Target Delivery Date:** 28 December 2026

---

## 1. Getting Started & Navigation

VIJAYAAP opens directly into the **Executive Power BI** workspace with all 26 Andhra Pradesh districts loaded and ready for interactive analysis—no login is required for read-only analytical exploration.

- **Left Sidebar Navigation:** Switch between the **12 primary workspaces** covering Executive BI, District Comparison, GIS Mapping, Livestock & Crosswalk, Digital Twin 2047, Investment & Monte Carlo, ML/XAI & Risk, Policy & AI Research, Capex Optimization, Shock Stress Testing, BI & Exports, and the Strategic Studios Hub (Phases 12–19).
- **Quick District Switcher:** Use the header dropdown (desktop) or the district selector inside the slide-over sidebar (mobile/tablet) to focus any workspace on a specific district.
- **Command Palette (`⌘K` / `Ctrl+K`):** Jump instantly to any district, workspace, or action from the keyboard.
- **Theme & Presentation Mode:** Toggle **Light / Dark Mode** or enter **Boardroom Presentation Mode** (hides chrome for cabinet and briefing screens) from the top bar.

---

## 2. Primary Workspaces Walkthrough

### 2.1 Executive Power BI Dashboard
- **Global Slicers:** Filter by **Macro-Region** (`All`, `North Andhra`, `Coastal Andhra`, `Rayalaseema`), **Price Basis** (`Current Prices` vs `Constant 2011–12 Prices`), and **Time Horizon** (`2024–25 Baseline`, `5-Yr Trend`, `2034 Projected`).
- **Domain Intelligence Strip:** View state/region summaries across Infrastructure & Port/Rail Readiness, Human Capital & Employment Base, Investment & Diversification, and Fiscal & Development Risk Posture (clearly flagging that district-level fiscal actuals remain pending official ingestion).
- **Interactive DEI Weighting:** Adjust the 6 Development Efficiency Index (DEI) factor sliders to test alternative policy weights in real time.
- **26-District Sortable Matrix & Exports:** Sort by GDDP, Per Capita Income, CAGR, DEI, or Risk Score, and export formula-safe CSV or formatted 5-sheet Excel (`.xlsx`) workbooks.
- **Data Provenance & External Dependencies Register:** Expand the collapsible provenance panel to inspect all 8 registered data sources and the 3 datasets explicitly marked as pending external official release.

### 2.2 District Comparator
Select 2 to 4 districts for side-by-side comparison across GDDP, Per Capita Income, sectoral composition (Agriculture / Industry / Services), infrastructure indices, and growth trajectories.

### 2.3 GIS & Spatial Map
- Interactive Leaflet (`EPSG:4326`) choropleth map plotting all 26 district centroids, 9 major AP ports/airports/SEZs, and geodesic Haversine distance buffers (km).
- Toggle between **Geographic Map** and **Schematic Contiguity View**, inspect Global Moran's I spatial autocorrelation, or upload an official **SOI / APSAC `.geojson`** boundary file at runtime to replace schematic polygons locally.

### 2.4 Livestock Census & 13-to-26 Crosswalk
- Inspect official 2007 vs 2019 Cattle & Buffalo census totals strictly preserved at the **original 13-district geography** (avoiding fabricated 26-district disaggregation).
- Review the 13-to-26 district reorganisation mapping table showing parent-to-child district lineages.

### 2.5 2047 Digital Twin & ETS Forecasting
- Model **What-If** industrial, agricultural, infrastructure, and demographic levers to project 2019–2047 GDDP and Per Capita Income trajectories with prediction intervals.
- Review **Holt Damped-Trend ETS** walk-forward backtest accuracy (MAPE/RMSE) per district.
- Signed-in users can save and reload custom scenario snapshots in Cloud Firestore.

### 2.6 Investment & Monte Carlo Studio
- Explore the 8-sector Investment Opportunity Score matrix across districts.
- Configure project capex, debt/equity, tariff/revenue, and cost assumptions to compute Unlevered FCFF **NPV**, **IRR**, **Payback**, and after-tax **DSCR**.
- Run seeded **1,000-trial Monte Carlo** NPV simulations and view ±15% Tornado sensitivity rankings.

### 2.7 ML Lab, SHAP, Spatial GCN & Risk Desk
- **Classification:** Stratified K-Fold Random Forest and Softmax GBDT accuracy and confusion matrices.
- **Clustering:** Exact Jacobi PCA projection + K-Means++ clusters with Silhouette and Davies-Bouldin scores.
- **Explainability:** 48-permutation Game-Theoretic SHAP feature contributions per district.
- **Anomalies & Spatial GNN:** Isolation Forest risk anomalies, 2-Layer Spatial GCN vs Non-Spatial MLP benchmark, and cloud-synced Risk Reviews.

### 2.8 Policy Intelligence, Hybrid RAG & AI Research
- **Streaming AI Research Assistant:** Ask policy or district questions; view live deterministic tool traces, clickable Hybrid RAG source citations, and post-generation grounding verification. If `GEMINI_API_KEY` is unavailable, VIJAYAAP automatically serves a structured deterministic Hybrid RAG brief.
- **Corpus Search & Report Studio:** Search policies, districts, livestock, and crosswalk records directly, or generate structured executive Markdown briefs.
- **Official Data Importer (Admin/Verified):** Upload official CSV/GeoJSON manifests with SHA-256 verification and manage verified district overrides.

### 2.9 Capex Optimizer, Shock Stress Tester & Strategic Studios (Phases 8–19)
- **Capex Optimizer:** Allocate state capital budgets across 26 districts under regional equity constraints.
- **Shock Stress Tester:** Simulate Bay of Bengal cyclone, Rayalaseema drought, port disruption, or IT slowdown impacts.
- **BI & Exports:** Download formatted `PDFKit` District Briefs, 4-page **Cabinet Economic Dossiers**, 5-sheet Excel workbooks, Power BI Star Schema feeds, and Power Query `.m` templates.
- **Strategic Studios Hub (Phases 12–19):** Access dedicated simulators for Swarna Andhra Vision 2047, Multi-Sector Investment Portfolio, Multimodal Logistics & Ports, Livestock & Dairy Value Chain, State Fiscal Sustainability, Clean Energy & Grid Transition, Workforce & Skills Dividend, and Water & Irrigation Resilience.

---

## 3. Accounts, Roles & Exports

| Role | Capabilities |
| :--- | :--- |
| **Guest (No Sign-In)** | Full read-only access to all 12 workspaces, simulators, ML lab, Hybrid RAG, and PDF/Excel/CSV/Power BI exports. |
| **Signed-In Analyst / Researcher** | All Guest features plus cloud-saved 2047 Digital Twin scenarios, Risk Reviews, and pending dataset provenance submissions. |
| **Verified Administrator** | All Analyst features plus approving dataset manifests and publishing verified district metric overrides in Firestore. |

All exported files carry `vijayaap-*` filenames and include generation timestamps, data provenance notes, and explicit disclosures of the 3 pending external official datasets.
