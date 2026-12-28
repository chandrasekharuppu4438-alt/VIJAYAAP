import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { performance } from 'node:perf_hooks';
import { createApp } from '../server';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { GisEngine } from '../src/gis/gisEngine';
import { defaultGisLayerService } from '../src/gis/gisLayerService';
import { buildDistanceSpatialWeights } from '../src/gis/spatialWeights';
import { computeGlobalMoransI } from '../src/gis/spatialStats';
import { SpatialIntelligenceService } from '../src/gis/spatialIntelligenceService';
import { buildDistrictGisCsv, THEMATIC_INDICATORS } from '../src/gis/thematicMapping';

const SAMPLE_VALID_GEOJSON = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      id: 'visakhapatnam',
      properties: { id: 'visakhapatnam', name: 'Visakhapatnam' },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [83.1, 17.6],
            [83.4, 17.6],
            [83.4, 17.9],
            [83.1, 17.9],
            [83.1, 17.6],
          ],
        ],
      },
    },
  ],
});

describe('Phase 3 Stage 12 — End-to-End GIS Workflow, Security & Performance Acceptance', () => {
  const createAuthedApp = () =>
    createApp({
      requireAuth: true,
      mlRateLimitMax: 100,
      verifyAuthToken: async (token: string) => {
        if (token === 'admin-token') {
          return { uid: 'u-admin', email: 'admin@ap.gov.in', emailVerified: true, role: 'Admin' };
        }
        if (token === 'analyst-token') {
          return { uid: 'u-analyst', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' };
        }
        return null;
      },
    });

  it('executes complete E2E workflow: sources -> auth -> ingest -> quality -> stats -> accessibility -> exports', async () => {
    const app = createAuthedApp();

    // 1. Source registration
    const srcRes = await request(app).get('/api/v1/gis/sources');
    expect(srcRes.status).toBe(200);
    expect(srcRes.body.summary.totalSources).toBeGreaterThanOrEqual(10);

    // 2. Protected Admin-only ingestion
    const ingestBody = {
      format: 'geojson',
      payload: SAMPLE_VALID_GEOJSON,
      metadata: {
        layerId: 'layer-admin-districts-26',
        datasetName: 'E2E Test GeoJSON',
        sourceName: 'Survey of India (Test Fixture)',
        sourceType: 'official_government',
        administrativeLevel: 'district',
        crs: 'EPSG:4326',
        originalFileName: 'e2e_districts.geojson',
        license: 'Test',
        adminOfficialAttestation: false,
      },
    };
    expect((await request(app).post('/api/v1/gis/ingest').send(ingestBody)).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/gis/ingest')
          .set('Authorization', 'Bearer analyst-token')
          .send(ingestBody)
      ).status
    ).toBe(403);

    const adminIngest = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer admin-token')
      .send(ingestBody);
    expect(adminIngest.status).toBe(200);
    expect(adminIngest.body.report.accepted).toBe(true);
    expect(adminIngest.body.report.resultingClassification).toBe('OFFICIAL_PENDING_VALIDATION');

    // Duplicate checksum rejected
    const dupIngest = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer admin-token')
      .send(ingestBody);
    expect(dupIngest.status).toBe(409);

    // 3. Quality assessment & history
    const assessRes = await request(app)
      .post('/api/v1/gis/quality/assess')
      .set('Authorization', 'Bearer admin-token')
      .send({});
    expect(assessRes.status).toBe(200);
    expect(assessRes.body.overview.isOfficialGovernmentCertification).toBe(false);

    const histRes = await request(app).get('/api/v1/gis/quality/history');
    expect(histRes.status).toBe(200);
    expect(histRes.body.history.length).toBeGreaterThanOrEqual(1);

    // 4. Spatial statistics security & execution
    expect(
      (
        await request(app)
          .post('/api/v1/gis/spatial-statistics')
          .set('Authorization', 'Bearer analyst-token')
          .send({ indicator: 'dei', weightingMethod: 'contiguity' })
      ).status
    ).toBe(422);

    expect(
      (
        await request(app)
          .post('/api/v1/gis/spatial-statistics')
          .set('Authorization', 'Bearer analyst-token')
          .send({ indicator: 'dei', permutations: 5000 })
      ).status
    ).toBe(400);

    const statsRes = await request(app)
      .post('/api/v1/gis/spatial-statistics')
      .set('Authorization', 'Bearer analyst-token')
      .send({ indicator: 'dei', weightingMethod: 'knn', permutations: 99 });
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.globalMoran.eligible).toBe(true);

    // 5. Accessibility execution & missing network guard
    expect(
      (
        await request(app)
          .post('/api/v1/gis/accessibility')
          .set('Authorization', 'Bearer analyst-token')
          .send({ distanceMethod: 'network-shortest-path' })
      ).status
    ).toBe(422);

    const accRes = await request(app)
      .post('/api/v1/gis/accessibility')
      .set('Authorization', 'Bearer analyst-token')
      .send({ distanceMethod: 'straight-line-haversine' });
    expect(accRes.status).toBe(200);
    expect(accRes.body.report.districts).toHaveLength(26);

    // 6. Cross-workspace service & CSV export
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const csv = buildDistrictGisCsv(analytics, THEMATIC_INDICATORS.dei, '2024-25');
    expect(csv.trim().split('\n')).toHaveLength(27);
  });

  it('meets performance benchmarks for 26-district bundle, GeoJSON validation, and 679-unit synthetic spatial weights', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const service = new SpatialIntelligenceService();

    const t0 = performance.now();
    const bundle = service.computeSpatialBundle(analytics);
    const t26 = performance.now() - t0;
    expect(bundle.lisa.units).toHaveLength(26);
    expect(t26).toBeLessThan(2000);

    const t1 = performance.now();
    const geoRes = GisEngine.validateBaselineDistrictGeoDataset();
    const tGeo = performance.now() - t1;
    expect(geoRes.validation.valid).toBe(true);
    expect(tGeo).toBeLessThan(500);

    const t2 = performance.now();
    const filtered = defaultGisLayerService.filterByAvailability('available');
    const tFilter = performance.now() - t2;
    expect(filtered.length).toBeGreaterThan(0);
    expect(tFilter).toBeLessThan(50);

    // 679-unit synthetic fixture benchmark
    const syntheticPoints = Array.from({ length: 679 }, (_, i) => ({
      id: `m-${i}`,
      lat: 13.0 + (i % 30) * 0.18,
      lng: 77.0 + Math.floor(i / 30) * 0.25,
    }));
    const syntheticIds = syntheticPoints.map((p) => p.id);
    const syntheticVals = syntheticPoints.map((_, i) => (i % 17) * 5 + 10);

    const t3 = performance.now();
    const w679 = buildDistanceSpatialWeights(syntheticPoints, {
      method: 'knn',
      k: 6,
      rowStandardize: true,
    });
    const moran679 = computeGlobalMoransI(syntheticIds, syntheticVals, w679, {
      permutations: 49,
      seed: 2026,
    });
    const t679 = performance.now() - t3;
    expect(moran679.eligible).toBe(true);
    expect(t679).toBeLessThan(5000);
  });
});
