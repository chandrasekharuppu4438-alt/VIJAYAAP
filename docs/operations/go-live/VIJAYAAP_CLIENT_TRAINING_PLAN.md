# VIJAYAAP — Client Training Plan (Administrators & Analysts)

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Audience:** State Planning Department Administrators, Data Stewards, Economists, District Analysts & Investors  
**Format:** Role-Based Hands-On Curriculum (2 Tracks · 90 Minutes Total)

---

## Track 1 — Administrator Training (40 Minutes)

### Module A1: User Access & Role Governance (10 min)
- Explain VIJAYAAP's three access tiers enforced server-side by `firestore.rules`:
  - **Guest:** Full read-only analytics and exports; zero Firestore access.
  - **Analyst / Researcher:** Verified Google Sign-In; owns personal `/scenarios`, `/riskReviews`, and `pending_review` `/datasetUploads`; reads published `/districtOverrides`.
  - **Administrator:** Bootstrap admin (`chandrasekharuppu4438@gmail.com`) or UID registered in `/admins/{uid}`; manages profiles, approves/rejects dataset manifests, resolves risk reviews, and publishes official district overrides.
- Demonstrate how to grant/revoke admin rights via `/admins/{uid}` without ever modifying `firestore.rules` to weaken access checks.

### Module A2: Official Data Ingestion & Provenance Governance (15 min)
- Review the 8 registered datasets (`DS-001`–`DS-008`) and the **3 explicitly disclosed external gaps** (SOI/APSAC polygons, 26-district livestock split, district fiscal actuals).
- Walk through downloading the canonical CSV template, computing/verifying SHA-256 checksums, submitting a `/datasetUploads` manifest, and publishing verified DES figures to `/districtOverrides/{districtId}` (noting `nddpCurrentCr <= gddpCurrentCr` and `0–100%` rule validation).

### Module A3: Scenario Governance, Security & Operational Monitoring (15 min)
- Review terminal `resolved` state protection on `/riskReviews` and ownership rules on `/scenarios`.
- Walk through Administrator security duties: quarterly `GEMINI_API_KEY` rotation in Secret Manager, maintaining Firebase Authorized Domains and `CORS_ALLOWED_ORIGINS`, monitoring `GET /api/v1/ready` and Prometheus `GET /api/v1/metrics`, and verifying daily backups of named Firestore database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`.

---

## Track 2 — Analyst & Researcher Training (50 Minutes)

### Module B1: Executive Dashboard, District Comparison & Sectoral Analysis (12 min)
- Use Region (`North Andhra`, `Coastal Andhra`, `Rayalaseema`), Price Basis (`Current` vs `Constant 2011–12`), and Time Horizon (`2024–25 Baseline`, `5-Yr Trend`, `2034 Projected`) slicers.
- Adjust the 6 DEI sensitivity sliders, open the **Data Provenance Register**, and use `⌘K` (or mobile drawer switcher) to compare 2–4 districts in **District Comparator**.

### Module B2: GIS Spatial Intelligence & Livestock Crosswalk (10 min)
- Inspect 26 district centroids, 9 real-coordinate AP ports/airports/SEZs, geodesic Haversine distance buffers, Global Moran's I, and the runtime `.geojson` uploader in **GIS & Spatial Map**.
- Navigate **Livestock & Crosswalk** to explain why 2007 vs 2019 Cattle & Buffalo census data remains strictly at the 13-district geography paired with the 13-to-26 boundary crosswalk (`CW-01`–`CW-13`).

### Module B3: Investment Modelling, Forecasting & Shock Analysis (14 min)
- **Investment & Monte Carlo:** Inspect the 8-sector Investment Opportunity Score matrix, run an Unlevered FCFF DCF (NPV, IRR, Payback, DSCR), and interpret the 1,000-trial Monte Carlo histogram & ±15% Tornado chart.
- **2047 Digital Twin & Holt ETS:** Adjust Industrial/Agri/Infrastructure levers to compare 2019–2047 trajectories and inspect walk-forward ETS MAPE accuracy.
- **Capex Optimizer, Shock Stress Lab & Phases 12–19 Studios:** Run a Bay of Bengal Cyclone shock and preview Vision 2047, Logistics, Dairy, State Fiscal, Clean Energy, Workforce, and Water studios.

### Module B4: Agentic AI Research Assistant & Governed Exports (14 min)
- Ask a grounded question in **Policy & AI Research** (English or Telugu-English), inspect live tool traces (`query_district_analytics`), click Hybrid RAG source excerpts, and read the **Grounding Verification Badge**.
- Generate and inspect all 4 executive export formats: **District Brief PDF**, **4-Page Cabinet Dossier PDF**, **5-Sheet Excel Workbook (`.xlsx`)**, and **Executive CSV** (verifying timestamps, SHA-256 hashes, and limitation disclosures).

---

## Practical Hands-On Training Exercises (Using Verified VIJAYAAP Data)

### Exercise 1 (Analyst): North Andhra Corridor Convergence Brief
1. Open **Executive Power BI** → filter Macro-Region to **`North Andhra`** (`2024–25 Baseline`, `Current Prices`).
2. Switch to **District Comparator** and compare **Visakhapatnam** (Rank `#1/26`, GDDP `₹1,28,400 Cr`, PCI `₹4,21,800`, DEI `84.4`, Services `55.4%`), **Anakapalli** (Rank `#10/26`, GDDP `₹58,200 Cr`, DEI `66.2`), and **Alluri Sitharama Raju** (Rank `#26/26`, GDDP `₹17,150 Cr`, Agriculture `54.6%`, DEI `29.1`).
3. Open **Livestock & Crosswalk** → locate **`CW-03: Visakhapatnam`** (`46` historical mandals → Visakhapatnam `11`, Anakapalli `24`, Alluri Sitharama Raju `11`) and confirm 2007 vs 2019 Visakhapatnam Original Cattle changed from `6,74,900` to `5,88,100` (`-12.9%`).
4. **Deliverable:** Export `vijayaap-districts-north-Andhra-current.csv` and `vijayaap-district-brief-visakhapatnam.pdf`; confirm both disclose the 3 pending external datasets.

### Exercise 2 (Analyst): Grounded AI Policy Query & Shock Stress Test
1. Open **Policy & AI Research** with **Visakhapatnam** active and ask: *"What is Visakhapatnam GDDP, real growth rate, and DEI rank?"*
2. Verify that `query_district_analytics` runs, `[DS-001]` is cited, and the verification badge reports `100%` matched analytical figures.
3. Open **Shock Stress Lab** → select **`Bay of Bengal Cyclone`** preset → download the 4-page Cabinet Dossier PDF and verify the limitations footer on Page 4.

### Exercise 3 (Administrator): Governance & Operational Health Check
1. Open `GET /api/v1/ready` and confirm `ready: true`, `districtsCount: 26`, `ragIndexReady: true`, `firebaseConfigPresent: true`, and `geminiConfigured: true`.
2. Inspect `GET /api/v1/metrics` and locate `ap_econ_http_errors_5xx_total` and `ap_econ_memory_rss_bytes`.
3. Review `firestore.rules` lines 330–357 (`/districtOverrides`) and verify that non-admin accounts cannot publish overrides (`isAdmin()` required).
