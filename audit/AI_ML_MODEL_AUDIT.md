# AI & ML Model Audit — AP Economic Intelligence AI

**Audit Date:** 2026-12-27  
**Inspected Files:** `src/ml/*.ts`, `src/ai/*.ts`, `src/utils/analytics.ts`

1. **Genuine ML Algorithms (`src/ml/`):**
   - **Random Forest & Softmax GBDT (`classificationShap.ts`):** 36/44 bagged CART trees and 24-round Softmax GBDT with 4-fold stratified CV (`fitStandardScaler` fit strictly inside train folds).
   - **PCA & K-Means++ (`pcaKmeans.ts`):** Cyclic Jacobi covariance eigendecomposition + `D^2`-weighted K-Means++ (12 restarts) with Silhouette & Davies-Bouldin (`k=3..6`).
   - **Isolation Forest, Holt ETS & Spatial GCN vs MLP (`anomalyGnnForecast.ts`):** Liu-Ting-Zhou Isolation Forest (64 trees, threshold `0.56`), expanding-window Holt Damped-Trend ETS vs naive drift MAPE, and 2-layer Kipf-Welling Spatial GCN vs `A=I` Non-Spatial MLP.
   - **48-Permutation SHAP (`classificationShap.ts`):** Monte Carlo Shapley values with additive efficiency correction (on `explainerModel` fit on `XFull`).
   - **Sample Size Caveat:** `N = 26` districts limits out-of-sample generalization.
2. **Financial & Simulation (`src/utils/analytics.ts`):** Unlevered FCFF discounted at WACC (debt-invariant NPV/IRR), separate CFADS/DSCR, seeded `Mulberry32` + Box-Muller Monte Carlo with shared inflation shock, ±15% Tornado sensitivity, and continuous 2026–2047 PCI trajectory.
3. **Hybrid RAG & Agentic AI (`src/ai/`):** Hybrid BM25 + **local** TF-IDF unigram/char-3-gram cosine RRF (`ragEngine.ts`), **15** Zod-validated deterministic tools (`agentTools.ts`), and stateless (`store: false`) Gemini orchestrator (`orchestrator.ts`) with post-generation citation/numeric grounding audit.
