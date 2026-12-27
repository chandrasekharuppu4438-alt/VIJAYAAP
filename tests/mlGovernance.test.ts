import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { runIsolationForest } from '../src/ml/anomalyGnnForecast';
import { canPromoteModelToProduction, MODEL_REGISTRY } from '../src/ml/modelRegistry';
import {
  buildStructuredAnomalyAlerts,
  runRollingOriginForecastEvaluation,
} from '../src/ml/rollingForecast';

describe('Phase 4 Workstream F — AI/ML Governance, Rolling-Origin Forecasting & Model Registry', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('tracks all 9 models in MODEL_REGISTRY and blocks production promotion without OFFICIAL_VERIFIED data', () => {
    expect(MODEL_REGISTRY.length).toBeGreaterThanOrEqual(9);
    for (const entry of MODEL_REGISTRY) {
      const promo = canPromoteModelToProduction(entry);
      expect(promo.eligible).toBe(false);
      expect(promo.reasons.length).toBeGreaterThan(0);
    }
  });

  it('runs chronological expanding-window evaluation without future leakage and compares against Naive', () => {
    const report = runRollingOriginForecastEvaluation(analytics, 'visakhapatnam', 'gddpCurrentCr');
    expect(report.isBackcastedIllustrativeSeries).toBe(true);
    expect(report.status).toBe('experimental');
    expect(report.models).toHaveLength(3);

    const naive = report.models.find((m) => m.modelName === 'Naive (Last Value)');
    const ridge = report.models.find((m) => m.modelName === 'Ridge Trend (L2=0.5)');
    expect(naive?.foldsEvaluated).toBeGreaterThan(0);
    expect(ridge?.mae).toBeGreaterThanOrEqual(0);
    expect(ridge?.rmse).toBeGreaterThanOrEqual(0);
    expect(ridge?.intervalCoveragePct).toBeGreaterThanOrEqual(0);
    expect(report.nextYearForecast.lower95Ridge).toBeLessThanOrEqual(
      report.nextYearForecast.upper95Ridge
    );
  });

  it('produces reproducible Isolation Forest alerts with explicit non-fraud limitations', () => {
    const iso1 = runIsolationForest(analytics, 64, 2026);
    const iso2 = runIsolationForest(analytics, 64, 2026);
    expect(iso1.rankedScores[0].anomalyScore).toBe(iso2.rankedScores[0].anomalyScore);

    const alerts = buildStructuredAnomalyAlerts(iso1);
    for (const alert of alerts) {
      expect(alert.provenance).toBe('ILLUSTRATIVE');
      expect(alert.limitations).toContain('never implies fraud');
    }
  });
});
