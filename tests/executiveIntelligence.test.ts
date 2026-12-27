import { describe, expect, it } from 'vitest';
import {
  buildExecutiveDataQualitySummary,
  buildExecutiveInsights,
  buildExecutiveKpiOverview,
  buildExecutiveTrendSeries,
  getDefaultExecutiveAnalytics,
} from '../src/data/unified/executiveIntelligence';

describe('Phase 4 Workstream C — Executive Intelligence Dashboard Engine', () => {
  const analytics = getDefaultExecutiveAnalytics();

  it('builds 12 executive KPIs with explicit MISSING handling for fiscal actuals and 26-district livestock', () => {
    const kpis = buildExecutiveKpiOverview(analytics, {
      districtId: 'all',
      sector: 'all',
      indicatorId: 'all',
      referencePeriod: '2024-25',
      provenance: 'all',
    });

    expect(kpis).toHaveLength(12);
    const fiscalDeficit = kpis.find((k) => k.id === 'kpi-fiscal-deficit');
    const livestock = kpis.find((k) => k.id === 'kpi-livestock');
    expect(fiscalDeficit?.isMissing).toBe(true);
    expect(fiscalDeficit?.numericValue).toBeNull();
    expect(livestock?.isMissing).toBe(true);
    expect(livestock?.provenance).toBe('MISSING');
  });

  it('filters KPIs by canonical district alias and provenance without fabricating values', () => {
    const vspOnly = buildExecutiveKpiOverview(analytics, {
      districtId: 'vizag',
      sector: 'industry',
      indicatorId: 'all',
      referencePeriod: '2024-25',
      provenance: 'ILLUSTRATIVE',
    });
    expect(vspOnly.length).toBeGreaterThan(0);
    expect(vspOnly.every((k) => k.provenance === 'ILLUSTRATIVE')).toBe(true);

    const gsdp = vspOnly.find((k) => k.id === 'kpi-gsdp');
    expect(gsdp?.label).toBe('District GDDP (Current)');
    expect(gsdp?.numericValue).toBeGreaterThan(0);
  });

  it('separates back-casted illustrative historical series from 2024-25 baseline', () => {
    const series = buildExecutiveTrendSeries(analytics, 'visakhapatnam');
    expect(series).toHaveLength(7); // 2019-20 .. 2024-25 + baseline
    expect(series[0].seriesType).toBe('Back-casted Illustrative');
    expect(series[series.length - 1].seriesType).toBe('Baseline 2024-25');
  });

  it('generates non-causal executive insights and data-quality summary with 680 vs 679 note', () => {
    const insights = buildExecutiveInsights(analytics, {
      districtId: 'all',
      sector: 'all',
      indicatorId: 'all',
      referencePeriod: '2024-25',
      provenance: 'all',
    });
    expect(insights.length).toBeGreaterThanOrEqual(3);
    expect(insights.some((i) => i.provenance === 'MISSING')).toBe(true);

    const summary = buildExecutiveDataQualitySummary();
    expect(summary.availableIndicatorsCount).toBeGreaterThan(0);
    expect(summary.missingIndicatorsCount).toBeGreaterThan(0);
    expect(summary.mandalDiscrepancyNote).toContain('680');
    expect(summary.mandalDiscrepancyNote).toContain('679');
  });
});
