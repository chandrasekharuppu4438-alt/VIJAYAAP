# Economic Formula & Analytical Engine Audit

**Audited File:** `/src/utils/analytics.ts` (495 lines) + `/src/components/LivestockCrosswalkModule.tsx`  
**Verification Method:** Line-by-line mathematical inspection + independent execution via `npx tsx` on live dataset inputs.

---

## 1. Master Formula Verification Summary

| # | Formula / Engine | Location | Category (True Nature) | Verification Result | Severity of Issues |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | District Economic Development Index (DEI) | `analytics.ts:44–106` | Deterministic composite index | **Verified** (minor missing-data caveat) | Low |
| 2 | Min-Max Normalisation | `analytics.ts:39–42` | Pure math utility | **Verified** | None |
| 3 | Weight Normalisation | `analytics.ts:48–62` | Pure math utility | **Verified** | None |
| 4 | Sector Diversification & HHI | `analytics.ts:108–115` | Deterministic economic index | **Verified** | None |
| 5 | Global Moran's I | `analytics.ts:238–278` | Spatial statistics (unweighted binary contiguity) | **Verified** (lacks p-value / Z-score test) | Low |
| 6 | Livestock Totals, Growth, CAGR & Density | `LivestockCrosswalkModule.tsx:21–32` | Deterministic census math | **Verified** | None |
| 7 | Investment Opportunity Score (IOS) | `analytics.ts:283–296` | Weighted screening score | **Verified** (clamped `[20, 98]` distorts tails) | Low |
| 8 | Financial Engine: NPV, IRR, Payback, DSCR | `analytics.ts:301–401` | Corporate finance DCF | **Partially Flawed** (levered interest tax shield in unlevered CF; pre-tax DSCR) | **Medium** |
| 9 | Monte Carlo Simulation & Tornado | `analytics.ts:419–518` | Stochastic simulation (1,000 runs) | **Verified** (UI thread sync; tornado bar scale bug in component) | Low |
| 10 | Digital Twin (2026–2047) | `analytics.ts:539–602` | Deterministic compound growth scenario | **Bug Found:** 2025→2026 PCI jump (`+38%` VSP); fan chart visual bug | **High** |
| 11 | "SHAP" Feature Attribution | `analytics.ts:198–232` | **Linear Additive Decomposition (NOT ML SHAP)** | Math exact (`φ₀+Σφᵢ=DEI`), **Mislabelled as SHAP** | **High (Scientific Honesty)** |
| 12 | "Class A–D" Classification | `analytics.ts:189–196` | **Hardcoded DEI Cutoffs (NOT Trained ML)** | Deterministic thresholds; circular if treated as ML | **High (Scientific Honesty)** |
| 13 | "K-Means" Clustering & "PCA" | `analytics.ts:136–155` | **Rule-based `if/else` & fixed linear weights (NOT K-Means/PCA)** | **Simulated / Hardcoded** | **High (Scientific Honesty)** |
| 14 | Economic Risk Score & Z-Score Anomaly | `analytics.ts:120–167` | Deterministic weighted index + Z-score | **Verified math**, heuristic thresholds (`|Z|>=1.55`) | Low |

---

## 2. Detailed Formula-by-Formula Audit

### 2.1 District Economic Development Index (DEI) & Normalisation
- **Mathematical Definition (Ch. 14)**:
  $$X'_{di} = \frac{X_{di} - X_{\min,i}}{X_{\max,i} - X_{\min,i}} \times 100, \quad DI_d = \sum_{k=1}^{6} \tilde{w}_k D_{d,k}, \quad \tilde{w}_k = \frac{w_k}{\sum_j w_j}$$
- **Implementation**: `minMaxNorm` handles `max === min` safely (returns `50`). Weights are normalised to sum to `1`. Note that only `gddpCurrentCr`, `perCapitaIncomeRs`, and `realGrowthPct` are dynamically min-max normalised; the other 5 dimensions average pre-scaled `0–100` fields directly.
- **Limitation / Correction**: Chapter 14.5 requires missing-data handling so missing sub-indicators are not silently treated as `0`, and raw sub-indicators (literacy, road length/km², irrigation %) should be explicitly normalised from raw physical units.

### 2.2 Sector Diversification & HHI
- **Mathematical Definition (Ch. 17.7)**:
  $$HHI = \sum_{i=1}^{3} s_i^2, \quad \text{Diversification} = \left(1 - \frac{HHI - 1/3}{1 - 1/3}\right) \times 100$$
- **Verification**: Exact match (`s1, s2, s3` sum to `1.0` across all 26 districts). Verified bounded in `[0, 100]`.

### 2.3 Global Moran's I Spatial Autocorrelation
- **Mathematical Definition (Ch. 41.5)**:
  $$I = \frac{n}{S_0} \frac{\sum_i \sum_j w_{ij}(x_i - \bar{x})(x_j - \bar{x})}{\sum_i (x_i - \bar{x})^2}$$
- **Verification**: Executed on symmetric 53-edge contiguity graph (`S0 = 106`, `n = 26`). Produced `I = +0.207` (DEI), `I = +0.097` (GDDP), `I = +0.117` (Risk). Math is **exact** for binary queen contiguity weights.
- **Required Enhancement**: Add expected value $E[I] = -1/(n-1) = -0.040$, analytical variance / permutation p-value (`999` permutations), and row-standardised spatial weights option.

### 2.4 Livestock CAGR, Density & Shares (`LivestockCrosswalkModule.tsx`)
- **Mathematical Definition (Ch. 9.5)**:
  $$L = C + B, \quad \text{CAGR} = \left(\frac{P_{2019}}{P_{2007}}\right)^{1/12} - 1, \quad D = \frac{P}{A}$$
- **Verification**: Verified on Srikakulam (`t07=952,500`, `t19=810,900`, `CAGR=-1.33%`, `Density=138.9/km²`) and Chittoor (`t07=1,231,000`, `t19=1,298,800`, `CAGR=+0.45%`, `Density=85.7/km²`). **100% mathematically accurate.**

### 2.5 Financial Engine (`computeFinancialFeasibility`)
- **Mathematical Definitions (Ch. 27)**:
  $$NPV = \sum_{t=1}^{n}\frac{CF_t}{(1+r)^t} - I_0, \quad 0 = \sum_{t=1}^{n}\frac{CF_t}{(1+IRR)^t} - I_0, \quad DSCR_t = \frac{\text{CFADS}_t}{\text{Principal}_t + \text{Interest}_t}$$
- **Execution Test (Food Processing Default: CAPEX ₹120 Cr, Rev ₹94 Cr, OPEX ₹62 Cr, WACC 11.5%, 10 yrs)**:
  - Computed: `NPV = ₹32.88 Cr`, `IRR = 16.64%`, `Simple Payback = 5.29 yrs`, `Discounted Payback = 7.72 yrs`, `Avg DSCR = 2.46x`.
- **Two Methodological Corrections Required**:
  1. **Unlevered vs Levered Cash Flow Consistency (`analytics.ts:346–352`)**: Tax is computed on `ebt = ebitda - depreciation - interest` (levered earnings), then `netCf = ebitda - tax` (which neither subtracts debt service for FCFE nor excludes interest tax shield for pure FCFF when discounted at WACC). Fix: compute pure **FCFF** (`ebitda - tax_on_ebit` using `ebit = ebitda - depreciation`) when discounting at after-tax WACC, and optionally report **FCFE** separately.
  2. **Pre-Tax DSCR (`analytics.ts:342`)**: Currently computes `ebitda / debtService`. Standard banking CFADS is `(ebitda - cashTaxes) / debtService`. Updating to after-tax CFADS avoids overstating debt-service coverage.

### 2.6 Monte Carlo Simulation (`runMonteCarloSimulation`)
- **Verification**: Seeded `Mulberry32` + Box-Muller normal generator (`iterations = 1000`, `seed = 2026`). Correlates revenue and OPEX via a shared `macroInflationShock`. On Food Processing default: `Mean NPV = ₹34.31 Cr`, `P(NPV > 0) = 72.6%`. Reproducible across identical seeds.
- **Required Corrections**:
  1. In `InvestmentMonteCarloModule.tsx:419–428`, tornado bar width uses `Math.min(100, Math.abs(row.lowImpactCr) * 1.1)` — for large projects (e.g., ₹450 Cr Solar Park), bars saturate at 100%. Normalize width relative to `maxAbsSwing`.
  2. Support Triangular and Uniform distributions explicitly (per Chapter 29.3) and offload >5,000-iteration runs to a Web Worker or backend job.

### 2.7 Economic Digital Twin (`simulateDistrictDigitalTwin`)
- **CRITICAL BUG VERIFIED (`analytics.ts:464`)**:
  - In 2025, `simulatedPciRs` uses `district.perCapitaIncomeRs` (`₹421,800` for Visakhapatnam).
  - In 2026, `simulatedPciRs` switches abruptly to `((simGddp * 0.9) * 100) / popLakhs` (`₹582,097` for Visakhapatnam — an impossible **+38.0% 1-year jump** under Baseline!).
  - **Root Cause**: Source dataset PCI/NDDP/Population mismatch + formula switch between 2025 and 2026.
  - **Fix**: Reconcile base-year `NDDP / Population = PCI` in dataset AND chain `simPci` continuously from the base-year PCI ratio (`basePci * (simGddp / baseGddp) / (pop_t / pop_0)`).
- **UI Chart Bug (`DigitalTwinModule.tsx:249–266`)**: Replace separate `<Area dataKey="upperBandCr" />` + `<Area dataKey="lowerBandCr" />` with a Recharts ranged area `[lowerBandCr, upperBandCr]` so the confidence interval shades strictly between lower and upper bounds.

### 2.8 Mislabelled ML / XAI / GNN Constructs (Strict Scientific Separation)

| Current UI Label | Actual Implementation in Code | Required Remediation |
| :--- | :--- | :--- |
| **"Local SHAP Attribution"** | Exact linear decomposition `(dimScore - stateMean) * weight` of the deterministic DEI formula | Rename to **"Additive DEI Factor Attribution"** until a real Python `shap.TreeExplainer` model is wired via FastAPI |
| **"K-Means Clusters"** | Hardcoded `if / else if` rules on `manufacturingIndex`, `agricultureSharePct`, `rainfallVariabilityRisk`, `deiScore` | Rename to **"Rule-Based Economic Archetypes"** OR implement real K-Means with Silhouette / Davies-Bouldin validation |
| **"PCA Structural Projection"** | Fixed manual linear combinations (`0.45*econ + 0.35*ind + 0.20*mkt`) | Implement true mean-centered covariance eigendecomposition / SVD PCA (with explained variance % per PC1/PC2) |
| **"ML Classification (Class A–D)"** | Deterministic DEI threshold cutoffs (`>=72`, `>=60`, `>=50`) | Clearly label as **"DEI Tier Classification"**; do not present as supervised ML until cross-validated on multi-year panel data |
| **"Spatial Graph (GNN)"** | Static 26-node / 53-edge contiguity overlay | Label as **"District Contiguity Graph (Spatial Weights Matrix)"** until PyTorch Geometric GCN/GAT experiments exist |
