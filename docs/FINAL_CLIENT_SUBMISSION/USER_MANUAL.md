# User Manual — AP Economic Intelligence AI

---

## 1. Navigation & Global Controls

The application provides **12 workspaces** organized into three groups in the left sidebar (also accessible via the **Command Palette**):

1. **Intelligence Core**
   - **Executive Power BI:** Filter by macro region (`North Andhra`, `Coastal Andhra`, `Rayalaseema`), toggle `Current` vs `Constant (2011–12)` prices, adjust the 6 DEI weights, view Power BI DAX/feeds, and export CSV or `.xlsx`.
   - **District Comparator:** Side-by-side comparison of any selected Andhra Pradesh districts across GDDP, PCI, sectoral GVA, and DEI sub-indices.
   - **GIS & Spatial Map:** Explore the 26-district Leaflet `EPSG:4326` map, inspect 9 ports/airports/SEZs, measure Haversine kilometer buffer catchments, upload custom `.geojson` boundaries, or toggle the Schematic Contiguity Graph.
   - **Livestock & Crosswalk:** Inspect 2007 vs 2019 Cattle & Buffalo census totals across the 13 original districts, 12-year CAGR, density, and the 13-to-26 district reorganisation crosswalk.

2. **Simulation & Finance**
   - **2047 Digital Twin:** Run 2019–2047 GDDP/PCI scenario projections (`Constrained`, `Baseline`, `Optimistic`, or custom levers), view Holt Damped-Trend ETS backtests, save scenarios to Firestore, and explore Swarna Andhra 2047, Clean Energy Grid, and Workforce Dividend panels.
   - **Investment & Monte Carlo:** Rank districts across 8 sectors, calculate Unlevered FCFF NPV/IRR/Payback/DSCR, run 1,000-trial seeded Monte Carlo simulations with ±15% Tornado sensitivity, and simulate the Dairy Value Chain.
   - **Capital Optimizer:** Solve statewide capital allocation and Pareto frontiers (`PortfolioFrontierPanel`, `FiscalSustainabilityPanel`).
   - **Shock Stress Lab:** Simulate macro-economic shocks, spatial contagion, and freight logistics corridor optimization (`LogisticsNetworkPanel`).

3. **Governance & AI**
   - **ML Lab, SHAP & Risk:** Inspect Stratified K-Fold Random Forest & Softmax GBDT classifiers, Jacobi PCA + K-Means++ clusters, 48-permutation Game-Theoretic SHAP waterfalls, Isolation Forest anomalies, Spatial GCN vs MLP benchmarks, and submit Analyst Risk Reviews.
   - **Policy & AI Research:** Ask questions in English or Telugu–English (`te-en`) using the live SSE streaming assistant backed by 15 deterministic tools and Hybrid RAG, generate 4 structured executive report types, upload datasets with SHA-256 provenance, or apply Admin district overrides.
   - **Policy ROI & Corridors:** Evaluate AP 2024–29 industrial policy incentives and corridor ROI.
   - **BI, Exports & Batch:** Download District Executive Briefs (`.pdf`), Cabinet Dossiers (`.pdf`), 5-sheet Excel Workbooks (`.xlsx`), Power BI `.m` templates, and monitor server-side async compute jobs.

---

## 2. Authentication & Roles

- Click **Sign In with Google** in the top bar to authenticate via Firebase Auth.
- **Analyst:** Can save cloud scenarios, submit risk reviews, and log dataset provenance uploads.
- **Admin:** Can additionally publish verified district overrides to Firestore.
