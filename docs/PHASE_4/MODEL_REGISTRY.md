# ML Model Registry (`src/ml/modelRegistry.ts`)

| Model ID | Model Name | Provenance | Validation Method | Status |
| :--- | :--- | :--- | :--- | :---: |
| `MDL-RF-CLASS-V1` | Random Forest Classifier | `ILLUSTRATIVE` | Stratified 4-Fold CV | `experimental` |
| `MDL-GBM-CLASS-V1` | Gradient Boosting Classifier | `ILLUSTRATIVE` | Stratified 4-Fold CV | `experimental` |
| `MDL-PCA-KMEANS-V1` | PCA + K-Means++ | `ILLUSTRATIVE` | Silhouette & Variance | `experimental` |
| `MDL-IFOREST-ANOM-V1` | Isolation Forest (64 trees) | `ILLUSTRATIVE` | Path-Length Scoring | `experimental` |
| `MDL-SHAP-PERM-V1` | Permutation SHAP | `ILLUSTRATIVE` | Exact Efficiency Axiom | `experimental` |
| `MDL-ETS-WALK-V1` | Holt Damped-Trend ETS | `ILLUSTRATIVE` | Walk-Forward ETS | `experimental` |
| `MDL-RIDGE-TIME-V1` | Ridge Time-Trend (`L2=0.5`) | `ILLUSTRATIVE` | Rolling-Origin vs Naive | `experimental` |
| `MDL-GCN-SPATIAL-V1` | 2-Layer Spatial GCN vs MLP | `ILLUSTRATIVE` | Transductive 4-Fold CV | `experimental` |
| `MDL-MC-NPV-V1` | Seeded Monte Carlo Simulator | `ESTIMATED` | Deterministic Seed | `validated` (Scenario-only) |
