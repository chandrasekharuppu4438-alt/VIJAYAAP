# VIJAYAAP — Phase 6 Forecast Validation Report (`P6-F01`)

**Engine:** `evaluatePhase6ForecastWithCoverage()` in `src/phase6/economicIntelligenceCore.ts`

## 1. Methodology
- **Chronological Expanding Window:** Minimum 3 training periods (`minTrain = 3`); each holdout `y[split]` is predicted strictly from `history[0..split-1]` using Ridge Trend (`L2=0.5`), preventing future leakage.
- **Prediction Intervals:** Half-width = `zMultiplier * resStd`, where `resStd` is computed exclusively from training-fold residuals (`sqrt(sum(r^2) / max(1, m - 2))`).
- **Empirical Coverage:** `(coveredCount / holdoutCount) * 100`.
- **Insufficient Data:** Returns `coverageStatus: 'unavailable'`, `empiricalCoveragePct: null`, and an explicit `unavailableReason` when `series.length <= 3`.

## 2. Verified Regression Tests (`tests/phase6Intelligence.test.ts`)
- **Insufficient samples (`3` points):** Returns `coverageStatus: 'unavailable'`, `holdoutCount: 0`, `empiricalCoveragePct: null`.
- **Over-coverage (`zMultiplier = 5.0`):** `100%` empirical coverage across 2 holdout folds.
- **Under-coverage (`zMultiplier = 0.05` on volatile shock):** `0%` empirical coverage.
- **Reproducibility:** Identical district outputs across repeated calls; `n=26` and back-casted 2019–2024 series limitations disclosed.
