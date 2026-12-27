import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  SpatialIntelligenceService,
  WORKSPACE_GIS_INTEGRATION_MATRIX,
} from '../src/gis/spatialIntelligenceService';

describe('Phase 3 Stage 11 — Cross-Workspace Spatial Intelligence Service', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const service = new SpatialIntelligenceService();

  it('registers GIS dependencies and missing-data disclosures for all 12 workspaces', () => {
    expect(WORKSPACE_GIS_INTEGRATION_MATRIX).toHaveLength(12);
    const ids = new Set(WORKSPACE_GIS_INTEGRATION_MATRIX.map((w) => w.workspaceId));
    expect(ids.size).toBe(12);
  });

  it('resolves stale or unknown district identifiers safely without returning undefined', () => {
    expect(service.resolveDistrictId('visakhapatnam', analytics)).toBe('visakhapatnam');
    expect(service.resolveDistrictId('non-existent-district', analytics)).toBe('visakhapatnam');
    expect(service.resolveDistrictId(undefined, analytics, 'ntr')).toBe('ntr');
  });

  it('filters districts by region/corridor and search query consistently', () => {
    const north = service.filterDistricts(analytics, { region: 'North Andhra' });
    expect(north.length).toBeGreaterThan(0);
    expect(north.every((d) => d.district.region === 'North Andhra')).toBe(true);

    const search = service.filterDistricts(analytics, { searchQuery: 'tirupati' });
    expect(search).toHaveLength(1);
    expect(search[0].district.id).toBe('tirupati');
  });

  it('retrieves unified district spatial context with provenance, risk, investment, and Digital Twin disclaimers', () => {
    const bundle = service.computeSpatialBundle(analytics);
    const ctx = service.getDistrictSpatialContext('visakhapatnam', analytics, bundle);

    expect(ctx.districtId).toBe('visakhapatnam');
    expect(ctx.economicIndicators.livestock26DistrictValue).toBeNull();
    expect(ctx.qualityAndProvenance.mandalGeometryAvailable).toBe(false);
    expect(ctx.qualityAndProvenance.classification).toBe('ILLUSTRATIVE');
    expect(ctx.riskContext.isModelEstimate).toBe(true);
    expect(ctx.investmentContext.causationDisclaimer).toContain('correlation only');
    expect(ctx.digitalTwinContext.isProjectionSimulation).toBe(true);
    expect(ctx.digitalTwinContext.horizonYears).toEqual([2034, 2047]);
  });

  it('compares two districts spatially while keeping 26-district livestock explicitly null', () => {
    const cmp = service.compareDistrictsSpatially('visakhapatnam', 'srikakulam', analytics);
    expect(cmp.districtA.districtId).toBe('visakhapatnam');
    expect(cmp.districtB.districtId).toBe('srikakulam');
    expect(cmp.deltas.livestockDelta).toBeNull();
    expect(cmp.missingDataNotes.length).toBeGreaterThan(0);
  });

  it('generates executive statewide spatial summary consistent with 26-district analytics', () => {
    const summary = service.getExecutiveSpatialSummary(analytics);
    expect(summary.totalDistricts).toBe(26);
    expect(summary.officiallyVerifiedLayersCount).toBe(0);
    expect(summary.meanDeiScore).toBeGreaterThan(0);
    expect(summary.gisPortfolioQualityScore).toBeGreaterThan(0);
  });
});
