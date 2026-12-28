import type { UnifiedProvenanceClassification } from '../data/unified/canonicalTypes';

export type ModelLifecycleStatus =
  | 'experimental'
  | 'validated'
  | 'approved_for_production'
  | 'retired';

export interface ModelRegistryEntry {
  modelId: string;
  modelName: string;
  version: string;
  objective: string;
  inputFeatures: string[];
  targetVariable: string;
  dataset: string;
  datasetVersion: string;
  dataProvenance: UnifiedProvenanceClassification;
  trainingPeriod: string;
  validationMethod: string;
  metricsSummary: string;
  creationDate: string;
  status: ModelLifecycleStatus;
  limitations: string;
}

export const MODEL_REGISTRY: ModelRegistryEntry[] = [
  {
    modelId: 'MDL-RF-CLASS-V1',
    modelName: 'Random Forest District Classifier',
    version: '1.0.0',
    objective: 'Classify 26 districts into development tiers (Class A–D).',
    inputFeatures: ['10 standardized economic, agri, industrial, infra & human-dev predictors'],
    targetVariable: 'devClass (Class A–D)',
    dataset: 'AP_DISTRICTS (26 districts)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: 'Stratified 4-Fold Cross-Validation (fold-isolated scaling)',
    metricsSummary: 'Evaluated via OOF Accuracy & Macro-F1 in runClassificationAndShap()',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'N=26 sample size and illustrative baseline preclude production promotion.',
  },
  {
    modelId: 'MDL-GBM-CLASS-V1',
    modelName: 'Gradient Boosting District Classifier',
    version: '1.0.0',
    objective: 'Additive tree boosting benchmark against Random Forest.',
    inputFeatures: ['10 standardized district predictors'],
    targetVariable: 'devClass (Class A–D)',
    dataset: 'AP_DISTRICTS (26 districts)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: 'Stratified 4-Fold Cross-Validation',
    metricsSummary: 'Evaluated via OOF Accuracy & Macro-F1',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'N=26 sample size; requires official multi-year panel for generalization.',
  },
  {
    modelId: 'MDL-PCA-KMEANS-V1',
    modelName: 'PCA + K-Means++ Clustering',
    version: '1.0.0',
    objective: 'Unsupervised dimensionality reduction and structural peer clustering.',
    inputFeatures: ['Standardized district feature matrix'],
    targetVariable: 'Unsupervised cluster assignment',
    dataset: 'AP_DISTRICTS (26 districts)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: 'Silhouette score & explained variance ratio',
    metricsSummary: 'PC1/PC2 variance explained + mean silhouette coefficient',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'Exploratory clustering only; sensitive to feature scaling.',
  },
  {
    modelId: 'MDL-IFOREST-ANOM-V1',
    modelName: 'Isolation Forest Structural Anomaly Detector',
    version: '1.0.0',
    objective: 'Detect multivariate structural outliers across 26 districts.',
    inputFeatures: ['10 standardized district predictors'],
    targetVariable: 'Anomaly score s(x, n) in (0, 1)',
    dataset: 'AP_DISTRICTS (26 districts)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: '64-tree seeded ensemble path-length scoring',
    metricsSummary: 'Ranked outlier scores & driver z-scores',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'Statistical outlier flags do NOT imply fraud, error, or policy failure.',
  },
  {
    modelId: 'MDL-SHAP-PERM-V1',
    modelName: 'Game-Theoretic Permutation SHAP',
    version: '1.0.0',
    objective: 'Local and global associative feature attribution.',
    inputFeatures: ['10 standardized district predictors'],
    targetVariable: 'Model prediction margin',
    dataset: 'AP_DISTRICTS (26 districts)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: 'Exact Shapley efficiency axiom verification',
    metricsSummary: 'Sum of SHAP values equals f(x) - E[f(X)]',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'Measures associative contribution only, NOT causal impact.',
  },
  {
    modelId: 'MDL-ETS-WALK-V1',
    modelName: 'Holt Damped-Trend ETS Forecaster',
    version: '1.0.0',
    objective: 'Walk-forward GDDP/PCI trajectory forecasting.',
    inputFeatures: ['Chronological GDDP/PCI series (2019–2025)'],
    targetVariable: 'Next-period GDDP (INR Cr)',
    dataset: 'AP_DISTRICTS.history (2019–2025)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2019–2024 expanding window',
    validationMethod: 'Expanding-window chronological walk-forward',
    metricsSummary: 'MAE, RMSE, sMAPE, Forecast Bias, 95% Interval Coverage vs Naive',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: '2019–2023 historical points are back-casted illustrative series.',
  },
  {
    modelId: 'MDL-RIDGE-TIME-V1',
    modelName: 'Ridge-Regularized Time-Trend Forecaster',
    version: '1.0.0',
    objective: 'Regularized trend baseline compared against Naive & OLS.',
    inputFeatures: ['Time index t (chronological)'],
    targetVariable: 'GDDP (INR Cr) / PCI (INR)',
    dataset: 'AP_DISTRICTS.history (2019–2025)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2019–2024 expanding window',
    validationMethod: 'Rolling-origin expanding window',
    metricsSummary: 'MAE, RMSE, sMAPE, Bias vs Naive baseline',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'Short 7-point back-casted series limits out-of-sample degrees of freedom.',
  },
  {
    modelId: 'MDL-GCN-SPATIAL-V1',
    modelName: '2-Layer Spatial GCN vs Non-Spatial MLP',
    version: '1.0.0',
    objective: 'Benchmark spatial graph message passing for district growth.',
    inputFeatures: ['10 predictors + 26-district adjacency graph'],
    targetVariable: 'realGrowthPct (%)',
    dataset: 'AP_DISTRICTS (26 nodes)',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ILLUSTRATIVE',
    trainingPeriod: '2024–25 Cross-Section',
    validationMethod: 'Transductive 4-fold CV (masked MSE on train nodes only)',
    metricsSummary: 'GCN vs MLP OOF RMSE, MAE, R²',
    creationDate: '2026-12-27',
    status: 'experimental',
    limitations: 'Illustrative adjacency & N=26 nodes; strictly experimental.',
  },
  {
    modelId: 'MDL-MC-NPV-V1',
    modelName: 'Seeded Monte Carlo Project Finance Simulator',
    version: '1.0.0',
    objective: 'Assumption-driven NPV/IRR uncertainty distribution.',
    inputFeatures: ['Capex, Revenue, Opex, Discount Rate, Seed'],
    targetVariable: 'Simulated NPV distribution (P10, Median, P90)',
    dataset: 'User-configured scenario parameters',
    datasetVersion: '2024-25-baseline-v1',
    dataProvenance: 'ESTIMATED',
    trainingPeriod: 'N/A (Stochastic Simulation)',
    validationMethod: 'Deterministic seed reproducibility & sensitivity check',
    metricsSummary: 'Reproducible percentiles under explicit Gaussian assumptions',
    creationDate: '2026-12-27',
    status: 'validated',
    limitations: 'Scenario simulation only; outputs depend on user assumptions.',
  },
];

export function canPromoteModelToProduction(entry: ModelRegistryEntry): {
  eligible: boolean;
  reasons: string[];
} {
  const reasons: string[] = [];
  if (entry.dataProvenance !== 'OFFICIAL_VERIFIED') {
    reasons.push(
      `Data provenance is "${entry.dataProvenance}"; production models require OFFICIAL_VERIFIED training data.`
    );
  }
  if (entry.status !== 'validated' && entry.status !== 'approved_for_production') {
    reasons.push(`Model status is "${entry.status}"; must pass formal validation first.`);
  }
  return {
    eligible: reasons.length === 0,
    reasons,
  };
}
