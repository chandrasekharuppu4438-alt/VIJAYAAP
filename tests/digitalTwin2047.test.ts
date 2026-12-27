import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  build2047BaselineRegistry,
  DIGITAL_TWIN_SCENARIOS,
  run2047ScenarioMonteCarlo,
  runDeterministic2047Scenario,
  TARGET_2047_REGISTRY,
} from '../src/data/unified/digitalTwin2047';

describe('Phase 4 Workstream G — Andhra Pradesh 2047 Digital Twin Governance & Scenarios', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('tracks baseline provenance and keeps missing fiscal baselines explicitly null', () => {
    const baseline = build2047BaselineRegistry(analytics, 'vizag');
    expect(baseline.length).toBeGreaterThanOrEqual(5);
    const fiscal = baseline.find((b) => b.indicatorId === 'IND-FISC-REVENUE-RATIO');
    expect(fiscal?.baselineValue).toBeNull();
    expect(fiscal?.provenance).toBe('MISSING');

    expect(TARGET_2047_REGISTRY.some((t) => t.classification === 'project_defined_target')).toBe(
      true
    );
    expect(TARGET_2047_REGISTRY.some((t) => t.classification === 'not_yet_defined')).toBe(true);
  });

  it('provides 8 deterministic scenarios with reconciled sectoral GVA and capex constraints', () => {
    expect(Object.keys(DIGITAL_TWIN_SCENARIOS)).toHaveLength(8);
    const bau = runDeterministic2047Scenario(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.business_as_usual
    );
    const highInv = runDeterministic2047Scenario(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.high_investment
    );

    expect(bau.isSimulationOnly).toBe(true);
    expect(highInv.gddp2047Cr).toBeGreaterThan(bau.gddp2047Cr);
    expect(
      Math.abs(highInv.sectoral2047.reconciledTotalCr - highInv.gddp2047Cr)
    ).toBeLessThan(0.05);
    expect(highInv.impliedCapexCeiling2047Cr).toBeGreaterThan(0);
  });

  it('runs reproducible seeded Monte Carlo percentiles (P10 <= P50 <= P90) and sensitivity ranking', () => {
    const mc1 = run2047ScenarioMonteCarlo(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.accelerated_development,
      { seed: 2047, iterations: 120 }
    );
    const mc2 = run2047ScenarioMonteCarlo(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.accelerated_development,
      { seed: 2047, iterations: 120 }
    );

    expect(mc1.p50Gddp2047Cr).toBe(mc2.p50Gddp2047Cr);
    expect(mc1.p10Gddp2047Cr).toBeLessThanOrEqual(mc1.p50Gddp2047Cr);
    expect(mc1.p50Gddp2047Cr).toBeLessThanOrEqual(mc1.p90Gddp2047Cr);
    expect(mc1.sensitivityRanking).toHaveLength(3);
  });
});
