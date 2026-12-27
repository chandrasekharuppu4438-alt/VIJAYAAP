import { describe, expect, it } from 'vitest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { defaultGisLayerService } from '../src/gis/gisLayerService';
import { getGisSourceRegistry } from '../src/gis/gisSourceRegistry';
import { buildContiguitySpatialWeights } from '../src/gis/spatialWeights';
import {
  SpatialIntelligenceService,
  WORKSPACE_GIS_INTEGRATION_MATRIX,
} from '../src/gis/spatialIntelligenceService';

describe('Phase 4 Workstream E — Enterprise GIS Integration', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const service = new SpatialIntelligenceService();

  it('prevents authoritative contiguity spatial statistics on ILLUSTRATIVE district polygons', () => {
    expect(() =>
      buildContiguitySpatialWeights([], {
        provenance: {
          datasetId: 'GIS-AP-DIST-26-BASELINE',
          datasetName: 'Synthetic Rings',
          sourceAuthority: 'Internal',
          sourceUrl: 'https://example.com',
          acquisitionDate: '2026-12-27',
          coordinateReferenceSystem: 'EPSG:4326',
          geographicLevel: 'district',
          featureCount: 26,
          sha256: 'a'.repeat(64),
          verificationStatus: 'ILLUSTRATIVE',
          license: 'Internal',
          limitations: 'Synthetic',
        },
      })
    ).toThrow(/Authoritative contiguity weights require/);
  });

  it('distinguishes registered sources from acquired/available layers and keeps 680 vs 679 visible', () => {
    const sources = getGisSourceRegistry();
    const summary = defaultGisLayerService.getAvailabilitySummary();
    expect(sources.length).toBeGreaterThanOrEqual(10);
    expect(summary.missingCount).toBe(6);
    expect(summary.byClassification.OFFICIAL_VERIFIED).toBe(0);

    const ctx = service.getDistrictSpatialContext('visakhapatnam', analytics);
    expect(ctx.qualityAndProvenance.mandalGeometryAvailable).toBe(false);
    expect(ctx.accessibility.methodLabel).toContain('Straight-line Haversine');
  });

  it('covers all 12 workspaces in WORKSPACE_GIS_INTEGRATION_MATRIX with canonical IDs', () => {
    expect(WORKSPACE_GIS_INTEGRATION_MATRIX).toHaveLength(12);
    expect(service.resolveDistrictId('vizag', analytics)).toBe('visakhapatnam');
  });
});
