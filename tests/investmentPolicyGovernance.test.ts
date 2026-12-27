import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { INVESTMENT_SECTORS } from '../src/data/apSupplemental';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  buildInvestmentOpportunityRegistry,
  computeNominalVsRealProjectMetrics,
  evaluateDistrictSuitability,
  evaluatePolicyRoiWithCounterfactual,
  SECTORAL_INVESTMENT_INTELLIGENCE,
} from '../src/data/unified/investmentIntelligence';

describe('Phase 4 Workstream H — Investment & Policy Intelligence Governance', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('registers investment opportunities as illustrative_opportunity and covers all 12 sectors', () => {
    const opportunities = buildInvestmentOpportunityRegistry(analytics);
    expect(opportunities.length).toBeGreaterThan(0);
    expect(opportunities.every((o) => o.opportunityClass === 'illustrative_opportunity')).toBe(true);
    expect(SECTORAL_INVESTMENT_INTELLIGENCE).toHaveLength(12);
  });

  it('computes 8-dimension district suitability with explicit formula, weights, and missing-data disclosure', () => {
    const suit = evaluateDistrictSuitability('vizag', analytics);
    expect(suit.districtId).toBe('visakhapatnam');
    expect(suit.definitiveRankingEligible).toBe(false);
    expect(suit.compositeSuitabilityScore).toBeGreaterThan(0);
    expect(Object.keys(suit.weights)).toHaveLength(8);
    expect(suit.missingData.some((m) => m.includes('MISSING'))).toBe(true);
  });

  it('computes Fisher-adjusted Nominal vs Real NPV and downside sensitivity', () => {
    const res = computeNominalVsRealProjectMetrics(INVESTMENT_SECTORS[0].defaultProject, 5.0);
    expect(res.realDiscountRatePct).toBeLessThan(INVESTMENT_SECTORS[0].defaultProject.discountRatePct);
    expect(res.realNpvCr).toBeGreaterThan(res.nominalNpvCr);
    expect(res.downsideNpvCr).toBeLessThan(res.nominalNpvCr);
  });

  it('distinguishes observed policy impact from modelled scenario uplift with counterfactual disclaimer', () => {
    const roi = evaluatePolicyRoiWithCounterfactual(
      analytics,
      'visakhapatnam',
      INVESTMENT_SECTORS[0].id
    );
    expect(roi.observedImpactNote).toContain('UNAVAILABLE');
    expect(roi.causationDisclaimer).toContain('not causal proof');
  });
});
