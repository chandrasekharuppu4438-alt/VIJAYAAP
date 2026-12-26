import type { ComputedDistrictAnalytics, DevelopmentClass } from '../types/economic';

export interface FeatureDefinition {
  key: string;
  label: string;
  unit: string;
  extractor: (item: ComputedDistrictAnalytics) => number;
}

/**
 * 10 leak-free district socio-economic & infrastructure predictors.
 * Strictly excludes target variables (deiScore, rank, devClass, compositeRiskScore)
 * to guarantee zero target leakage during cross-validation and SHAP attribution.
 */
export const ML_FEATURE_DEFS: FeatureDefinition[] = [
  {
    key: 'urbanisationPct',
    label: 'Urbanisation Rate',
    unit: '%',
    extractor: (a) => a.district.urbanisationPct,
  },
  {
    key: 'literacyPct',
    label: 'Literacy Rate',
    unit: '%',
    extractor: (a) => a.district.literacyPct,
  },
  {
    key: 'cropProductivityScore',
    label: 'Crop Productivity',
    unit: 'idx',
    extractor: (a) => a.district.cropProductivityScore,
  },
  {
    key: 'irrigationCoveragePct',
    label: 'Irrigation Coverage',
    unit: '%',
    extractor: (a) => a.district.irrigationCoveragePct,
  },
  {
    key: 'livestockDensityIndex',
    label: 'Livestock Density',
    unit: 'idx',
    extractor: (a) => a.district.livestockDensityIndex,
  },
  {
    key: 'manufacturingIndex',
    label: 'Manufacturing Base',
    unit: 'idx',
    extractor: (a) => a.district.manufacturingIndex,
  },
  {
    key: 'msmeDensityScore',
    label: 'MSME Density',
    unit: 'idx',
    extractor: (a) => a.district.msmeDensityScore,
  },
  {
    key: 'roadDensityIndex',
    label: 'Road Connectivity',
    unit: 'idx',
    extractor: (a) => a.district.roadDensityIndex,
  },
  {
    key: 'portRailAccessScore',
    label: 'Port & Rail Access',
    unit: 'idx',
    extractor: (a) => a.district.portRailAccessScore,
  },
  {
    key: 'powerWaterReadiness',
    label: 'Power & Water Infra',
    unit: 'idx',
    extractor: (a) => a.district.powerWaterReadiness,
  },
];

export const DEV_CLASSES: DevelopmentClass[] = ['Class A', 'Class B', 'Class C', 'Class D'];

export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface FeatureDataset {
  districtIds: string[];
  districtNames: string[];
  featureKeys: string[];
  featureLabels: string[];
  X: number[][];
  yDei: number[];
  yClassIdx: number[];
  yGrowth: number[];
}

export function extractDistrictFeatureDataset(
  analytics: ComputedDistrictAnalytics[]
): FeatureDataset {
  const X = analytics.map((item) => ML_FEATURE_DEFS.map((f) => f.extractor(item)));
  return {
    districtIds: analytics.map((a) => a.district.id),
    districtNames: analytics.map((a) => a.district.name),
    featureKeys: ML_FEATURE_DEFS.map((f) => f.key),
    featureLabels: ML_FEATURE_DEFS.map((f) => f.label),
    X,
    yDei: analytics.map((a) => a.deiScore),
    yClassIdx: analytics.map((a) => Math.max(0, DEV_CLASSES.indexOf(a.devClass))),
    yGrowth: analytics.map((a) => a.district.realGrowthPct),
  };
}

export interface StandardScaler {
  means: number[];
  stds: number[];
}

export function fitStandardScaler(X: number[][]): StandardScaler {
  const n = X.length;
  const p = X[0]?.length ?? 0;
  const means = new Array<number>(p).fill(0);
  const stds = new Array<number>(p).fill(1);
  if (n === 0) return { means, stds };

  for (let j = 0; j < p; j++) {
    let sum = 0;
    for (let i = 0; i < n; i++) sum += X[i][j];
    means[j] = sum / n;
  }

  for (let j = 0; j < p; j++) {
    let sq = 0;
    for (let i = 0; i < n; i++) {
      const diff = X[i][j] - means[j];
      sq += diff * diff;
    }
    const s = Math.sqrt(sq / Math.max(1, n));
    stds[j] = s > 1e-9 ? s : 1;
  }

  return { means, stds };
}

export function transformWithScaler(X: number[][], scaler: StandardScaler): number[][] {
  return X.map((row) =>
    row.map((val, j) => (val - scaler.means[j]) / (scaler.stds[j] || 1))
  );
}

export function euclideanDistance(a: number[], b: number[]): number {
  let sq = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    sq += d * d;
  }
  return Math.sqrt(sq);
}
