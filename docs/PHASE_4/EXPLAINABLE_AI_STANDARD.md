# Explainable AI & Anomaly Detection Standard

## Explainable AI (`classificationShap.ts`)
- **Associative Attribution Only:** Permutation SHAP values explain model prediction margins ($f(x) - E[f(X)]$) under the exact Shapley efficiency axiom. They measure statistical association within the `N=26` model, **not** causal policy impact.

## Anomaly Detection (`rollingForecast.ts` & `anomalyGnnForecast.ts`)
- **Structured Alerts (`buildStructuredAnomalyAlerts`):** Every Isolation Forest outlier alert reports `indicatorTriggered`, `whatChanged` (driver z-score), `referencePeriod`, `baseline`, `detectionThreshold`, `provenance`, and an explicit limitation that structural outliers do **not** imply fraud or misconduct.
