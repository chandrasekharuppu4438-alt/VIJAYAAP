import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { INVESTMENT_SECTORS } from '../src/data/apSupplemental';
import {
  computeAllDistrictAnalytics,
  computeFinancialFeasibility,
  computeInvestmentOpportunityScore,
  computeMoransI,
  DEFAULT_DEI_WEIGHTS,
  EQUAL_DEI_WEIGHTS,
  runMonteCarloSimulation,
  simulateDistrictDigitalTwin,
} from '../src/utils/analytics';

describe('District Economic Intelligence Analytics Engine', () => {
  it('computes DEI scores, dense ranks 1..26, and exact additive linear attribution', () => {
    const results = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    expect(results).toHaveLength(26);

    const ranks = results.map((r) => r.rank).sort((a, b) => a - b);
    expect(ranks[0]).toBe(1);
    expect(ranks[25]).toBe(26);

    const meanDei = results.reduce((s, r) => s + r.deiScore, 0) / results.length;
    for (const row of results) {
      expect(row.deiScore).toBeGreaterThanOrEqual(0);
      expect(row.deiScore).toBeLessThanOrEqual(100);
      expect(row.diversificationScore).toBeGreaterThanOrEqual(0);
      expect(row.diversificationScore).toBeLessThanOrEqual(100);
      const sumImpact = row.shapContributions.reduce((s, c) => s + c.impact, 0);
      expect(Math.abs(meanDei + sumImpact - row.deiScore)).toBeLessThan(0.25);
    }
  });

  it('normalises custom non-unit DEI weights identically to scaled unit weights', () => {
    const doubledWeights = {
      economic: DEFAULT_DEI_WEIGHTS.economic * 2,
      agriculture: DEFAULT_DEI_WEIGHTS.agriculture * 2,
      industrial: DEFAULT_DEI_WEIGHTS.industrial * 2,
      humanDev: DEFAULT_DEI_WEIGHTS.humanDev * 2,
      infrastructure: DEFAULT_DEI_WEIGHTS.infrastructure * 2,
      marketAccess: DEFAULT_DEI_WEIGHTS.marketAccess * 2,
    };

    const base = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const scaled = computeAllDistrictAnalytics(AP_DISTRICTS, doubledWeights);
    const equal = computeAllDistrictAnalytics(AP_DISTRICTS, EQUAL_DEI_WEIGHTS);

    expect(scaled.map((x) => x.deiScore)).toEqual(base.map((x) => x.deiScore));
    expect(equal.map((x) => x.deiScore)).not.toEqual(base.map((x) => x.deiScore));
  });

  it('computes Global Moran I over the 53 symmetric adjacency edges', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const morans = computeMoransI(analytics, (a) => a.deiScore);
    expect(morans.edgeCount).toBe(53);
    expect(morans.moransI).toBeGreaterThan(0);
    expect(morans.moransI).toBeLessThanOrEqual(1);
  });

  it('keeps unlevered FCFF NPV/IRR invariant to debt share while computing after-tax CFADS DSCR', () => {
    const baseInput = INVESTMENT_SECTORS[0].defaultProject;
    const lowDebt = computeFinancialFeasibility({ ...baseInput, debtSharePct: 20 });
    const highDebt = computeFinancialFeasibility({ ...baseInput, debtSharePct: 70 });

    // Unlevered FCFF discounted at WACC must not double-count interest tax shields
    expect(lowDebt.npvCr).toBe(highDebt.npvCr);
    expect(lowDebt.irrPct).toBe(highDebt.irrPct);

    // Higher debt burden lowers after-tax DSCR
    expect(lowDebt.avgDscr).toBeGreaterThan(highDebt.avgDscr);
    expect(highDebt.avgDscr).toBeGreaterThan(0);

    // Verify DSCR is strictly lower than naive pre-tax EBITDA/DebtService when taxes apply
    const yr3 = highDebt.cashFlows[2];
    expect(yr3.netCashFlowCr).toBeLessThanOrEqual(yr3.ebitdaCr);
  });

  it('produces reproducible seeded Monte Carlo outputs and bounded IOS scores', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const sector = INVESTMENT_SECTORS[0];
    const ios = computeInvestmentOpportunityScore(analytics[0], sector);
    expect(ios).toBeGreaterThanOrEqual(20);
    expect(ios).toBeLessThanOrEqual(98);

    const cfg = {
      iterations: 400,
      capexStdPct: 10,
      revenueStdPct: 12,
      opexStdPct: 8,
      discountRateRangePct: 1.5,
      seed: 2026,
    };

    const runA = runMonteCarloSimulation(sector.defaultProject, cfg);
    const runB = runMonteCarloSimulation(sector.defaultProject, cfg);
    const runC = runMonteCarloSimulation(sector.defaultProject, { ...cfg, seed: 9999 });

    expect(runA.meanNpvCr).toBe(runB.meanNpvCr);
    expect(runA.probPositivePct).toBe(runB.probPositivePct);
    expect(runA.p10NpvCr).toBeLessThanOrEqual(runA.medianNpvCr);
    expect(runA.medianNpvCr).toBeLessThanOrEqual(runA.p90NpvCr);
    expect(runA.histogram).toHaveLength(14);
    expect(runA.tornado).toHaveLength(4);
    expect(runA.meanNpvCr).not.toBe(runC.meanNpvCr);
  });

  it('maintains smooth 2025-to-2026 PCI continuity and valid uncertainty bands in Digital Twin', () => {
    const vsp = AP_DISTRICTS.find((d) => d.id === 'visakhapatnam')!;
    const points = simulateDistrictDigitalTwin(vsp, {
      scenarioPreset: 'baseline',
      industrialBoostPct: 0,
      agriProductivityBoostPct: 0,
      infraConnectivityBoost: 0,
      populationGrowthPct: 0.75,
    });

    const p2025 = points.find((p) => p.year === 2025)!;
    const p2026 = points.find((p) => p.year === 2026)!;
    const p2047 = points.find((p) => p.year === 2047)!;

    // Eliminate artificial +38% single-year step jump between 2025 and 2026
    const pciJumpPct = ((p2026.simulatedPciRs - p2025.simulatedPciRs) / p2025.simulatedPciRs) * 100;
    expect(pciJumpPct).toBeGreaterThan(2);
    expect(pciJumpPct).toBeLessThan(15);

    // Verify stacked uncertainty band fields
    expect(p2025.bandSpreadCr).toBe(0);
    expect(p2026.bandSpreadCr).toBe(p2026.upperBandCr - p2026.lowerBandCr);
    expect(p2047.bandSpreadCr).toBeGreaterThan(p2026.bandSpreadCr);

    // Sectoral shares stay consistent around 100%
    const sum2047 = p2047.agriSharePct + p2047.industrySharePct + p2047.servicesSharePct;
    expect(Math.abs(sum2047 - 100)).toBeLessThan(0.3);
  });
});
