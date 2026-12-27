# Final Model Evaluation Report — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Inspected Files:** `src/ml/*.ts`, `src/utils/analytics.ts`, `src/utils/*Engine.ts`, `src/utils/*Optimizer.ts`

---

## 1. Scientific Verification of ML & Forecasting Models (`src/ml/`)

| Model | File & Function | Implementation Verdict | Validation, Leakage & Reproducibility |
| :--- | :--- | :--- | :--- |
| **Random Forest** | `classificationShap.ts` (`RandomForestClassifier`, `RandomForestRegressor`) | **Genuine** bagged CART (36/44 trees, `maxDepth=4`, Gini / variance reduction) | 4-fold stratified CV (`buildStratifiedFolds`); `fitStandardScaler` fit strictly inside train fold; seeded `Mulberry32` |
| **Gradient Boosting** | `classificationShap.ts` (`GradientBoostedClassifier`) | **Genuine** multi-class Softmax GBDT (24 rounds, `lr=0.18`, `maxDepth=2`) | Same 4-fold stratified CV & leak-free fold scaler; compared against RF |
| **PCA** | `pcaKmeans.ts` (`runPcaAndKMeans`, `jacobiEigenSymmetric`) | **Genuine** sample covariance `(1/(n-1)) Z^T Z` + cyclic Jacobi eigendecomposition | Deterministic sign convention; tolerance `1e-10`, max 60 sweeps |
| **K-Means++** | `pcaKmeans.ts` (`runKMeansPlusPlus`, `computeClusteringMetrics`) | **Genuine** `D^2`-weighted seeding (12 restarts) + Silhouette & Davies-Bouldin (`k=3..6`) | `assignClusterSemanticLabels` uses deterministic threshold rules for human-readable cluster names |
| **Isolation Forest** | `anomalyGnnForecast.ts` (`runIsolationForest`) | **Genuine** Liu-Ting-Zhou (2008) (64 trees, `subsampleSize=16`, `2^(-avgLen/cN)`) | Outlier threshold `0.56` is hardcoded; subsamples 16/26 rows |
| **Holt Damped-Trend ETS** | `anomalyGnnForecast.ts` (`fitHoltDampedEts`, `runDistrictEtsWalkForward`) | **Genuine** ETS `(A,Ad,N)` grid search (`alpha`, `beta`, `phi`) by SSE | Expanding-window walk-forward (`values.slice(0, t+1)`); benchmarked against naive drift MAPE |
| **Game-Theoretic SHAP** | `classificationShap.ts` (`runClassificationAndShap`) | **Genuine** 48-permutation Monte Carlo Shapley values with efficiency correction | `explainerModel` is fit on `XFull` (in-sample explanation). Separate `analytics.ts` `shapContributions` is linear DEI attribution |
| **Spatial GCN vs MLP** | `anomalyGnnForecast.ts` (`trainTwoLayerGraphNet`, `runSpatialGnnBenchmark`) | **Genuine** 2-layer Kipf & Welling GCN (`Ã = D^(-1/2)(A+I)D^(-1/2)`, LeakyReLU, 220 epochs) vs `A=I` MLP | Fold scaler & target standardization fit strictly on `trainMask`; transductive `AX` uses all node features with `y` masked |

### Critical Scientific Limitation (`N = 26`)
With only **26 districts** (`p = 10` features), 4-fold CV leaves ~6–7 test districts per fold, and `trainTwoLayerGraphNet` (`hiddenDim=8`, 97 parameters) trains on ~19–20 nodes per fold relying on `L2=0.02` regularization. Reported ML metrics demonstrate algorithmic correctness on the baseline dataset, **not** generalizable state-level predictive accuracy.

---

## 2. Financial, Monte Carlo & Optimization Verification (`src/utils/`)

- **FCFF vs FCFE & WACC (`computeFinancialFeasibility`, `analytics.ts` L331–444):** Computes **unlevered FCFF** (`ebitda - unleveredTax`) discounted at `discountRatePct` (WACC). `npvCr` and `irrPct` are invariant to `debtSharePct` (verified in `tests/analytics.test.ts`), avoiding interest tax-shield double-counting. Separate `cashTaxWithDebt` is used for CFADS/DSCR (`avgDscr`). FCFE is not modeled.
- **Payback:** Fractional linear interpolation on unlevered FCFF for both Simple and Discounted Payback.
- **Monte Carlo (`runMonteCarloSimulation`, L465–564):** Seeded `Mulberry32` + Box-Muller normal sampling with shared `macroInflationShock ~ N(0, 0.025)` inducing positive correlation between `revMult` and `opexMult`. Sensitivity Tornado shocks Revenue/OPEX/CAPEX `±15%` and Discount Rate `±200 bps`.
- **2034/2047 Digital Twin (`simulateDistrictDigitalTwin`, L591–672):** Anchors 2026–2047 projections to `gddpCurrentCr`, `populationLakhs`, and `perCapitaIncomeRs`, ensuring smooth 2025→2026 PCI continuity and widening uncertainty bands (`tests/analytics.test.ts`).
- **Additional Engines:** `budgetOptimizer.ts`, `portfolioOptimizer.ts`, `stressTestEngine.ts`, `policyIncentiveEngine.ts`, `vision2047Engine.ts`, `logisticsNetworkEngine.ts`, `dairyValueChainEngine.ts`, `fiscalSustainabilityEngine.ts`, `cleanEnergyGridEngine.ts`, and `workforceDividendEngine.ts` all have dedicated passing test suites.
