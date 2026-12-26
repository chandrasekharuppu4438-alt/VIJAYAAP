import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  ML_FEATURE_DEFS,
  runClassificationAndShap,
  runDistrictEtsWalkForward,
  runFullMlPipeline,
  runIsolationForest,
  runPcaAndKMeans,
  runSpatialGnnBenchmark,
} from '../src/ml/index';

describe('Phase 4 Genuine ML, Game-Theoretic SHAP, ETS & Spatial GCN Suite', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('enforces strictly leak-free feature selection excluding targets and composite risk', () => {
    const keys = new Set(ML_FEATURE_DEFS.map((f) => f.key));
    expect(keys.size).toBe(10);
    expect(keys.has('deiScore')).toBe(false);
    expect(keys.has('rank')).toBe(false);
    expect(keys.has('devClass')).toBe(false);
    expect(keys.has('compositeRiskScore')).toBe(false);
    expect(keys.has('realGrowthPct')).toBe(false);
  });

  it('computes exact Jacobi covariance PCA and K-Means++ diagnostics across k=3..6', () => {
    const res = runPcaAndKMeans(analytics, 4, 2026);
    expect(res.kSelected).toBe(4);
    expect(res.points).toHaveLength(26);
    expect(res.components).toHaveLength(5);

    // Eigenvalues must be sorted monotonically non-increasing
    for (let i = 1; i < res.components.length; i++) {
      expect(res.components[i - 1].eigenvalue).toBeGreaterThanOrEqual(res.components[i].eigenvalue);
    }
    expect(res.components[0].explainedVariancePct).toBeGreaterThan(20);
    expect(res.components[res.components.length - 1].cumulativeVariancePct).toBeLessThanOrEqual(100);

    // K-Means++ metrics valid across k=3..6
    expect(res.kDiagnostics.map((d) => d.k)).toEqual([3, 4, 5, 6]);
    for (const diag of res.kDiagnostics) {
      expect(diag.silhouetteScore).toBeGreaterThanOrEqual(-1);
      expect(diag.silhouetteScore).toBeLessThanOrEqual(1);
      expect(diag.daviesBouldinIndex).toBeGreaterThan(0);
      expect(diag.inertia).toBeGreaterThan(0);
    }
    expect(res.clusterSummaries.reduce((s, c) => s + c.count, 0)).toBe(26);
  });

  it('validates Stratified K-Fold CV classifiers and exact Shapley efficiency axiom across all 26 districts', () => {
    const res = runClassificationAndShap(analytics, 4, 2026);
    expect(res.models).toHaveLength(2);
    expect(Number.isFinite(res.regressorCvRmse)).toBe(true);
    expect(res.regressorCvRmse).toBeGreaterThan(0);
    expect(Number.isFinite(res.regressorCvR2)).toBe(true);

    for (const model of res.models) {
      expect(model.accuracy).toBeGreaterThanOrEqual(0);
      expect(model.accuracy).toBeLessThanOrEqual(1);
      expect(model.macroF1).toBeGreaterThanOrEqual(0);
      expect(model.macroF1).toBeLessThanOrEqual(1);
      expect(model.outOfFoldPredictions).toHaveLength(26);

      const cmTotal = model.confusionMatrix.flat().reduce((a, b) => a + b, 0);
      expect(cmTotal).toBe(26);
    }

    // Shapley efficiency axiom: |phi_0 + sum(phi_j) - f(x)| < 0.05 for every district
    for (const item of analytics) {
      const exp = res.districtShap[item.district.id];
      expect(exp).toBeDefined();
      expect(exp.contributions).toHaveLength(10);
      expect(exp.efficiencyResidual).toBeLessThan(0.05);
      const sumPhi = exp.contributions.reduce((s, c) => s + c.shapValue, 0);
      expect(Math.abs(exp.baseValuePhi0 + sumPhi - exp.predictedDei)).toBeLessThan(0.05);
    }

    // Global Mean |SHAP| sorted descending
    for (let i = 1; i < res.globalShapImportance.length; i++) {
      expect(res.globalShapImportance[i - 1].meanAbsShap).toBeGreaterThanOrEqual(
        res.globalShapImportance[i].meanAbsShap
      );
    }
  });

  it('scores structural multivariate outliers via Isolation Forest in (0, 1)', () => {
    const iso = runIsolationForest(analytics, 64, 2026);
    expect(iso.rankedScores).toHaveLength(26);
    for (let i = 0; i < iso.rankedScores.length; i++) {
      const row = iso.rankedScores[i];
      expect(row.anomalyScore).toBeGreaterThan(0);
      expect(row.anomalyScore).toBeLessThan(1);
      expect(row.avgPathLength).toBeGreaterThan(0);
      if (i > 0) {
        expect(iso.rankedScores[i - 1].anomalyScore).toBeGreaterThanOrEqual(row.anomalyScore);
      }
    }
  });

  it('runs Holt Damped-Trend ETS expanding-window walk-forward backtest with properly ordered 80%/95% intervals', () => {
    const vsp = AP_DISTRICTS.find((d) => d.id === 'visakhapatnam')!;
    const ets = runDistrictEtsWalkForward(vsp, 5);

    expect(ets.backtestPoints.length).toBeGreaterThanOrEqual(3);
    expect(ets.backtestMaeCr).toBeGreaterThanOrEqual(0);
    expect(ets.backtestRmseCr).toBeGreaterThanOrEqual(ets.backtestMaeCr);
    expect(ets.backtestMapePct).toBeGreaterThanOrEqual(0);
    expect(ets.naiveDriftMapePct).toBeGreaterThanOrEqual(0);

    const forecastPts = ets.series.filter((s) => s.type === 'forecast');
    expect(forecastPts).toHaveLength(5);
    for (let i = 0; i < forecastPts.length; i++) {
      const pt = forecastPts[i];
      expect(pt.lower95Cr).toBeLessThanOrEqual(pt.lower80Cr);
      expect(pt.lower80Cr).toBeLessThanOrEqual(pt.forecastCr);
      expect(pt.forecastCr).toBeLessThanOrEqual(pt.upper80Cr);
      expect(pt.upper80Cr).toBeLessThanOrEqual(pt.upper95Cr);
      if (i > 0) {
        const prevWidth = forecastPts[i - 1].upper95Cr - forecastPts[i - 1].lower95Cr;
        const currWidth = pt.upper95Cr - pt.lower95Cr;
        expect(currWidth).toBeGreaterThanOrEqual(prevWidth);
      }
    }
  });

  it('benchmarks 2-Layer Spatial GCN against Non-Spatial MLP on identical transductive CV splits', () => {
    const gnn = runSpatialGnnBenchmark(analytics, 4, 2026);
    expect(gnn.graphNodes).toBe(26);
    expect(gnn.graphEdges).toBeGreaterThan(40);
    expect(Number.isFinite(gnn.gcnOofRmse)).toBe(true);
    expect(Number.isFinite(gnn.mlpBaselineOofRmse)).toBe(true);
    expect(gnn.gcnOofRmse).toBeGreaterThan(0);
    expect(gnn.mlpBaselineOofRmse).toBeGreaterThan(0);
    expect(gnn.predictions).toHaveLength(26);

    for (const pred of gnn.predictions) {
      expect(pred.topNeighbors.length).toBeGreaterThan(0);
      expect(pred.topNeighbors[0].weight).toBeGreaterThan(0);
    }

    // Orchestrator smoke test
    const full = runFullMlPipeline(analytics, { kClusters: 5, cvFolds: 4, seed: 2026 });
    expect(full.parameters).toEqual({ kClusters: 5, cvFolds: 4, seed: 2026 });
    expect(full.pcaKmeans.kSelected).toBe(5);
  });
});
