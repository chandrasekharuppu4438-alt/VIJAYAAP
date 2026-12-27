# VIJAYAAP — Phase 6 Forecast Validation Report

**Branch:** `phase-6/corrective-implementation`  
**Engine:** `evaluatePhase6ForecastWithCoverage()` in `src/phase6/economicIntelligenceCore.ts`  
**UI:** `src/components/phase6/Phase6ForecastPanel.tsx`

## 1. Chronological Calibration & Anti-Leakage Methodology
- **Chronological Ordering:** Input series are always sorted ascending by `year` before splitting, preventing future leakage even on unsorted inputs.
- **Rolling-Origin Out-of-Sample Calibration (`rolling_origin_oos_conformal`):** When `series.length >= 6`, expanding-window 1-step-ahead out-of-sample residuals are collected for `split = 3 .. n - 3` (`calibrationSampleCount >= 1`) and used to compute empirical conformal interval bounds for holdout periods without future data leakage.
- **Small-Sample Fallback (`training_residual_uncalibrated`):** For `4 <= series.length < 6`, training-only residuals are used and explicitly labeled uncalibrated.
- **Insufficient Data (`unavailable`):** For `series.length <= 3`, returns `coverageStatus: 'unavailable'`, `empiricalCoveragePct: null`, and `calibrationSampleCount: 0`.
- **Non-Guarantee Disclosure:** `confidenceGuaranteeNote` explicitly states: *"Nominal confidence level is NOT a guaranteed 95% prediction interval without sufficient out-of-sample calibration evidence."*

## 2. Verified Test Coverage (`tests/phase6Intelligence.test.ts`)
- Insufficient samples (`3` points) → `unavailable`, `empiricalCoveragePct: null`.
- Unsorted vs sorted `6`-point series → identical `100%` empirical coverage (`rolling_origin_oos_conformal`, `calibrationSampleCount >= 1`).
- Undercoverage (`0%`) on volatile shock series with tight `zMultiplier = 0.05`.
- `n = 26` cross-sectional and back-casted 2019–2024 series limitations disclosed in both API and UI.
