import type { ComputedDistrictAnalytics } from '../types/economic';
import type { UnifiedProvenanceClassification } from '../data/unified/canonicalTypes';
import type { IsolationForestResult } from './anomalyGnnForecast';

export type ForecastModelName = 'Naive (Last Value)' | 'OLS Linear Trend' | 'Ridge Trend (L2=0.5)';

export interface RollingForecastMetrics {
  modelName: ForecastModelName;
  foldsEvaluated: number;
  mae: number;
  rmse: number;
  smapePct: number;
  forecastBias: number;
  intervalCoveragePct: number;
  beatsNaiveRmse: boolean;
}

export interface RollingOriginDistrictReport {
  districtId: string;
  districtName: string;
  targetField: 'gddpCurrentCr' | 'pciRs';
  unit: string;
  provenance: UnifiedProvenanceClassification;
  isBackcastedIllustrativeSeries: true;
  status: 'experimental';
  yearsObserved: number[];
  actualSeries: Array<{ year: number; actual: number }>;
  nextYearForecast: {
    targetYear: number;
    naive: number;
    ols: number;
    ridge: number;
    lower95Ridge: number;
    upper95Ridge: number;
  };
  models: RollingForecastMetrics[];
  limitation: string;
}

export interface StructuredAnomalyAlert {
  districtId: string;
  districtName: string;
  anomalyScore: number;
  indicatorTriggered: string;
  whatChanged: string;
  referencePeriod: string;
  baseline: string;
  detectionThreshold: string;
  provenance: UnifiedProvenanceClassification;
  limitations: string;
}

function fitLinearOrRidge(xs: number[], ys: number[], l2: number): { slope: number; intercept: number } {
  const n = xs.length;
  if (n < 2) {
    return { slope: 0, intercept: ys[0] ?? 0 };
  }
  const xMean = xs.reduce((s, v) => s + v, 0) / n;
  const yMean = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = l2;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - xMean;
    num += dx * (ys[i] - yMean);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = yMean - slope * xMean;
  return { slope, intercept };
}

function computeMetrics(
  modelName: ForecastModelName,
  actuals: number[],
  preds: number[],
  lowers: number[],
  uppers: number[],
  naiveRmse: number
): RollingForecastMetrics {
  const n = actuals.length || 1;
  let absSum = 0;
  let sqSum = 0;
  let smapeSum = 0;
  let biasSum = 0;
  let covered = 0;

  for (let i = 0; i < actuals.length; i++) {
    const err = preds[i] - actuals[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    biasSum += err;
    const denom = Math.abs(actuals[i]) + Math.abs(preds[i]);
    smapeSum += denom > 0 ? (2 * Math.abs(err)) / denom : 0;
    if (actuals[i] >= lowers[i] && actuals[i] <= uppers[i]) {
      covered += 1;
    }
  }

  const mae = Number((absSum / n).toFixed(2));
  const rmse = Number(Math.sqrt(sqSum / n).toFixed(2));
  const smapePct = Number(((smapeSum / n) * 100).toFixed(2));
  const forecastBias = Number((biasSum / n).toFixed(2));
  const intervalCoveragePct = Number(((covered / n) * 100).toFixed(1));

  return {
    modelName,
    foldsEvaluated: actuals.length,
    mae,
    rmse,
    smapePct,
    forecastBias,
    intervalCoveragePct,
    beatsNaiveRmse: modelName !== 'Naive (Last Value)' && rmse < naiveRmse,
  };
}

/**
 * Strict chronological expanding-window (rolling-origin) forecast evaluator.
 * Never uses future observations or random splits.
 */
export function runRollingOriginForecastEvaluation(
  analytics: ComputedDistrictAnalytics[],
  districtId: string,
  targetField: 'gddpCurrentCr' | 'pciRs' = 'gddpCurrentCr'
): RollingOriginDistrictReport {
  const row = analytics.find((a) => a.district.id === districtId) ?? analytics[0];
  const sortedHistory = [...row.district.history].sort((a, b) => a.year - b.year);
  const years = sortedHistory.map((h) => h.year);
  const values = sortedHistory.map((h) =>
    targetField === 'gddpCurrentCr' ? h.gddpCurrentCr : h.pciRs
  );

  const actuals: number[] = [];
  const naivePreds: number[] = [];
  const olsPreds: number[] = [];
  const ridgePreds: number[] = [];
  const naiveLow: number[] = [];
  const naiveHigh: number[] = [];
  const olsLow: number[] = [];
  const olsHigh: number[] = [];
  const ridgeLow: number[] = [];
  const ridgeHigh: number[] = [];

  // Minimum 3 historical points before first expanding-window forecast
  const minTrain = Math.min(3, Math.max(1, values.length - 1));
  for (let split = minTrain; split < values.length; split++) {
    const trainX = years.slice(0, split);
    const trainY = values.slice(0, split);
    const testX = years[split];
    const testY = values[split];

    const naiveHat = trainY[trainY.length - 1];
    const olsFit = fitLinearOrRidge(trainX, trainY, 0);
    const ridgeFit = fitLinearOrRidge(trainX, trainY, 0.5);
    const olsHat = olsFit.intercept + olsFit.slope * testX;
    const ridgeHat = ridgeFit.intercept + ridgeFit.slope * testX;

    // Empirical residual std from training window only (leakage-free)
    const trainRes = trainX.map(
      (x, idx) => trainY[idx] - (ridgeFit.intercept + ridgeFit.slope * x)
    );
    const resStd =
      Math.sqrt(trainRes.reduce((s, r) => s + r * r, 0) / Math.max(1, trainRes.length)) ||
      Math.abs(naiveHat) * 0.05;
    const halfWidth = 1.96 * resStd;

    actuals.push(testY);
    naivePreds.push(naiveHat);
    olsPreds.push(olsHat);
    ridgePreds.push(ridgeHat);

    naiveLow.push(naiveHat - halfWidth);
    naiveHigh.push(naiveHat + halfWidth);
    olsLow.push(olsHat - halfWidth);
    olsHigh.push(olsHat + halfWidth);
    ridgeLow.push(ridgeHat - halfWidth);
    ridgeHigh.push(ridgeHat + halfWidth);
  }

  const naiveMetrics = computeMetrics('Naive (Last Value)', actuals, naivePreds, naiveLow, naiveHigh, Infinity);
  const olsMetrics = computeMetrics('OLS Linear Trend', actuals, olsPreds, olsLow, olsHigh, naiveMetrics.rmse);
  const ridgeMetrics = computeMetrics('Ridge Trend (L2=0.5)', actuals, ridgePreds, ridgeLow, ridgeHigh, naiveMetrics.rmse);

  const lastYear = years[years.length - 1] ?? 2024;
  const nextYear = lastYear + 1;
  const fullOls = fitLinearOrRidge(years, values, 0);
  const fullRidge = fitLinearOrRidge(years, values, 0.5);
  const fullNaive = values[values.length - 1] ?? 0;
  const nextOls = fullOls.intercept + fullOls.slope * nextYear;
  const nextRidge = fullRidge.intercept + fullRidge.slope * nextYear;
  const margin = 1.96 * (ridgeMetrics.rmse || Math.abs(nextRidge) * 0.05);

  return {
    districtId: row.district.id,
    districtName: row.district.name,
    targetField,
    unit: targetField === 'gddpCurrentCr' ? 'INR Crore' : 'INR / Person / Yr',
    provenance: 'ILLUSTRATIVE',
    isBackcastedIllustrativeSeries: true,
    status: 'experimental',
    yearsObserved: years,
    actualSeries: years.map((y, idx) => ({ year: y, actual: values[idx] })),
    nextYearForecast: {
      targetYear: nextYear,
      naive: Number(fullNaive.toFixed(1)),
      ols: Number(nextOls.toFixed(1)),
      ridge: Number(nextRidge.toFixed(1)),
      lower95Ridge: Number((nextRidge - margin).toFixed(1)),
      upper95Ridge: Number((nextRidge + margin).toFixed(1)),
    },
    models: [naiveMetrics, olsMetrics, ridgeMetrics],
    limitation:
      '2019–2023 historical observations are back-casted illustrative series; forecasts are experimental and NOT official government projections.',
  };
}

export function buildStructuredAnomalyAlerts(
  isolationForest: IsolationForestResult
): StructuredAnomalyAlert[] {
  return isolationForest.rankedScores
    .filter((s) => s.isOutlier)
    .map((s) => ({
      districtId: s.districtId,
      districtName: s.districtName,
      anomalyScore: Number(s.anomalyScore.toFixed(3)),
      indicatorTriggered: s.driverFeature,
      whatChanged: `${s.driverFeature} deviates by z=${s.driverZScore.toFixed(2)} from the 26-district mean.`,
      referencePeriod: '2024–25 Analytical Baseline',
      baseline: '26-district standardized feature distribution',
      detectionThreshold: `Isolation Forest s(x, n) >= ${isolationForest.threshold.toFixed(2)}`,
      provenance: 'ILLUSTRATIVE',
      limitations:
        'Statistical outlier detection reflects structural economic dispersion only; never implies fraud, misconduct, or data tampering.',
    }));
}
