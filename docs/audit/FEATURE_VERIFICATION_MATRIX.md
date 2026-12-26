# Feature Verification Matrix — Seven Existing Workspaces

**Audit Scope:** Code-level verification, data lineage classification, formula validation, interactive handler inspection, export verification, and test coverage across all 7 UI modules.

---

## Summary Verification Matrix

| # | Workspace & File | Exists & Compiles | Data Provenance | Math Correctness | Interactive Controls | Charts Computed Live | Exports | API / Persistence | Error Handling | Automated Tests |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | **Executive Power BI** (`ExecutiveDashboard.tsx`) | Yes (`tsc` + `vite` pass) | **Calibrated / Illustrative** baseline | **Mostly accurate** (PCI/NDDP source mismatch; DEI/HHI accurate) | Region filter, Current/Constant toggle, DEI weight presets + 6 sliders, search, sort, DAX copy, row/bar click | Yes (live Recharts from `analytics`) | CSV export works (`Blob` download) + App Brief `.md` | Client memory only (no Power BI Embedded API) | Empty search state handled | **None** |
| 2 | **GIS & Spatial Intelligence** (`GisSpatialModule.tsx`) | Yes | **Schematic SVG** + calibrated indicators | Moran's I **correct**; Buffer distance **approximate planar** | 7 metric layers, Ports/SEZ toggle, GNN graph toggle, labels, zoom, hub selector, buffer slider, click district/neighbor | Yes (SVG polygons + live Moran's I) | **No map PNG/GeoJSON export** | Client-side only (no PostGIS / Leaflet) | Safe fallback to `analytics[0]` | **None** |
| 3 | **Livestock & Crosswalk** (`LivestockCrosswalkModule.tsx`) | Yes | **Unverified / Illustrative** 13-district counts + crosswalk | **Formulas verified** (`L=C+B`, 12-yr CAGR, Density, Shares) | Region filter, 4 metric tabs (`Combined`, `Cattle`, `Buffalo`, `Density`) | Yes (live Recharts grouped bars) | **No CSV/PDF export** | Static TS array | Zero-division guarded | **None** |
| 4 | **2034/2047 Digital Twin** (`DigitalTwinModule.tsx`) | Yes | **Back-casted** 2019–25 + **Deterministic simulation** 2026–47 | **2 bugs found:** 2025→2026 PCI jump (`+38%` VSP); lower band shading fills to 0 | District selector, 3 presets, 4 What-If sliders, reset, save/delete snapshots | Yes (live Composed + Area charts) | **No CSV/PDF export** | `localStorage` (`ap_econ_saved_scenarios_v1`) | `localStorage` try/catch | **None** |
| 5 | **Investment & Monte Carlo** (`InvestmentMonteCarloModule.tsx`) | Yes | **Illustrative** sector templates + user inputs | **Mostly verified** (NPV, IRR, Payback, MC work; unlevered/levered CF tax blend & pre-tax DSCR caveat) | Sector selector, 8 district cards, 9 financial inputs, 3 MC volatility sliders, resample seed button | Yes (live Cash Flow, MC Histogram, Tornado) | **No Excel/PDF export** | Client-side only (not saved to DB) | Min/max input clamps; IRR returns `null` if unsolvable | **None** |
| 6 | **ML, SHAP & Risk Desk** (`MlXaiRiskModule.tsx`) | Yes | **Rule-based / Simulated ML** on calibrated data | Linear DEI decomposition **mathematically exact** (`φ₀+Σφᵢ=DEI`), but **not true ML/SHAP/K-Means** | District selector, PCA scatter click, Risk filter tabs, Analyst `Acknowledge/Reviewed` toggle | Yes (Recharts Scatter + Bar) | **No export** | Review state is ephemeral React state (lost on reload) | Safe fallback | **None** |
| 7 | **Policy & AI Research** (`PolicyAiResearchModule.tsx`) | Yes | **Curated policy summaries** + **Live Gemini API** | Policy relevance is **heuristic rule scoring** | Chat input, EN / Telugu-EN toggle, suggested prompts, AI report generator, policy search/filter, governance tabs | N/A (text + tables + cards) | AI Report `.md` download works | Live `POST /api/v1/ai/research` (**verified HTTP 200**) & `/api/v1/ai/report` | Displays HTTP/API errors in UI; **no timeout** | **None** |

---

## Detailed Module-by-Module Findings

### 1. Executive Power BI Dashboard
- **Working**: Live recomputation of all 26 district rankings when adjusting DEI weights; responsive Recharts bar & stacked regional charts; sortable 10-column table; CSV export (`ap-economic-intelligence-districts-{priceBasis}.csv`); DAX snippet copy button.
- **Missing vs Blueprint (Ch. 43–45)**: Real Power BI REST API embed token flow, Power BI Embedded iframe, Row-Level Security (RLS) role enforcement, Excel/PDF exports, and drill-through subpages.

### 2. GIS & Spatial Economic Intelligence
- **Working**: Smooth interactive district selection, hover tooltips, zoom (`85%–145%`), dynamic sequential/risk choropleth legend, live Moran's I calculation (`+0.207` for DEI across 53 edges), buffer radius catchment highlighting.
- **Missing vs Blueprint (Ch. 41)**: Leaflet or MapLibre GL tile/vector renderer, authentic `EPSG:4326` GeoJSON polygons from Survey of India/AP Revenue, PostGIS spatial queries, network travel-time accessibility, and map image/GeoJSON export.

### 3. Livestock Census & Boundary Crosswalk
- **Working**: Clean separation of historical 13-district census observations from the 26-district structure (honoring Chapter 10.6), accurate CAGR/density/share calculations, full 13-row crosswalk view.
- **Missing vs Blueprint (Ch. 9–10)**: Official verified DAHD 18th (2007) and 20th (2019) census counts, mandal-level crosswalk verification against AP Gazette G.O.s, livestock choropleth map, and data export.

### 4. Forecasting & 2034/2047 Economic Digital Twin
- **Working**: Interactive scenario presets and sliders, real-time sectoral share rebalancing, `localStorage` persistence of up to 8 saved snapshots.
- **Bugs Identified**:
  1. `simulateDistrictDigitalTwin` produces a discontinuous PCI jump between 2025 (reported `perCapitaIncomeRs`) and 2026 (`(simGddp * 0.9 * 100) / popLakhs`).
  2. In `DigitalTwinModule.tsx:249–266`, the `<Area dataKey="lowerBandCr" fillOpacity={0.0} />` does not mask the `<Area dataKey="upperBandCr" />`, so the blue uncertainty fill extends from `upperBandCr` down to `0` rather than forming a true fan band `[lowerBandCr, upperBandCr]`.
- **Missing vs Blueprint (Ch. 21–22, 28, 30)**: ARIMA, SARIMA, Prophet, LSTM/GRU/TFT models, chronological expanding-window backtesting, and server-side scenario persistence.

### 5. Investment Intelligence & Monte Carlo Simulation
- **Working**: Live sector ranking across 26 districts, real-time NPV/IRR/Payback/DSCR calculation, reproducible 1,000-run Monte Carlo simulation with seed resampling, NPV histogram, and sensitivity tornado.
- **Limitations**: Cash-flow tax/debt-service blending needs alignment (see `ECONOMIC_FORMULA_AUDIT.md`); tornado bar widths use a fixed `* 1.1` scaling constant instead of normalizing to max swing; no PDF/Excel feasibility export; projects are not saved server-side.

### 6. ML Classification, Explainable AI & Risk Monitoring
- **Working**: Clean interactive PCA scatter plot, additive feature breakdown chart, risk filter tabs, and analyst acknowledgement button.
- **Critical Honesty Gap**: No trained ML models exist. Classification, clustering, PCA coordinates, and SHAP bars are deterministic TypeScript calculations. Analyst review acknowledgements are stored only in ephemeral React `useState` (not persisted).

### 7. Policy Intelligence, Gemini Research Assistant & Automated Reporting
- **Working**: Confirmed live `POST /api/v1/ai/research` returned `HTTP 200` with accurate grounded comparisons of Visakhapatnam and Tirupati and policy citations. Report `.md` download works cleanly.
- **Limitations**: ~49s observed latency on live test with no server/client timeout; heuristic substring citation matching can yield false positives; no vector database/pgvector RAG over real PDF policy circulars; no conversation history persistence or multi-turn memory chaining.
