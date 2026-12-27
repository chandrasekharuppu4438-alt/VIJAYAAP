# Phase 4 — Workstream F: AI & ML Validation Report

## 1. Validation Principles
- **No Unsubstantiated Accuracy Claims:** No model is claimed to achieve 90%–95% production accuracy; all `N=26` cross-sectional and 7-point back-casted models remain classified `experimental`.
- **Leakage Prevention:** Classification models use fold-isolated standardization (`fitStandardScaler` strictly on training folds); time-series forecasting uses strict chronological expanding-window evaluation (`runRollingOriginForecastEvaluation`); Spatial GCN uses masked MSE on training nodes only.
- **Provenance Separation:** All baseline district models explicitly carry `dataProvenance: 'ILLUSTRATIVE'`.

## 2. Production Eligibility Gate
`canPromoteModelToProduction()` in [`src/ml/modelRegistry.ts`](../../src/ml/modelRegistry.ts) blocks promotion of every model trained on `ILLUSTRATIVE` or `ESTIMATED` data until `OFFICIAL_VERIFIED` panel datasets are acquired.
