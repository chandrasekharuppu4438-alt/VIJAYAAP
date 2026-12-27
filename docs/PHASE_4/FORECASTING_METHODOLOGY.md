# Economic Forecasting Methodology (`src/ml/rollingForecast.ts`)

- **Chronological Expanding Window:** Starts at `minTrain = 3` observations and steps forward one period at a time without shuffling or future data leakage.
- **Baselines Compared:** `Naive (Last Value)`, `OLS Linear Trend`, and `Ridge Trend (L2=0.5)`, alongside `runDistrictEtsWalkForward` (Holt Damped-Trend ETS).
- **Reported Metrics:** `MAE`, `RMSE`, `sMAPE (%)`, `Forecast Bias`, and empirical `95% Prediction Interval Coverage` computed from training-window residuals only.
- **Status:** `experimental` — 2019–2023 historical series in `apDistricts.ts` are back-casted illustrative observations.
