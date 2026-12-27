import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';

describe('Phase 3 Stage 7 — GIS REST API Security, Validation & Contract Tests', () => {
  const authedApp = () =>
    createApp({
      requireAuth: true,
      mlRateLimitMax: 30,
      verifyAuthToken: async (token) =>
        token === 'valid-jwt'
          ? { uid: 'u-1', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' }
          : null,
    });

  it('serves GET /api/v1/gis/overview, /layers, /layers/:id, and /administrative-units', async () => {
    const app = authedApp();

    const overview = await request(app).get('/api/v1/gis/overview');
    expect(overview.status).toBe(200);
    expect(overview.body.success).toBe(true);
    expect(overview.body.hierarchy.availableDistricts).toBe(26);
    expect(overview.body.hierarchy.availableMandalRecords).toBe(0);
    expect(overview.body.layerSummary.totalRegistered).toBe(17);

    const missingLayers = await request(app).get('/api/v1/gis/layers?availability=missing');
    expect(missingLayers.status).toBe(200);
    expect(missingLayers.body.count).toBe(6);

    const portLayer = await request(app).get('/api/v1/gis/layers/layer-ports-ap');
    expect(portLayer.status).toBe(200);
    expect(portLayer.body.layer.dataClassification).toBe('ESTIMATED');
    expect(portLayer.body.compatibility.compatible).toBe(true);

    const missingLayerId = await request(app).get('/api/v1/gis/layers/does-not-exist');
    expect(missingLayerId.status).toBe(404);

    const units = await request(app).get('/api/v1/gis/administrative-units?level=district');
    expect(units.status).toBe(200);
    expect(units.body.count).toBe(26);
  });

  it('enforces Firebase authentication on POST /api/v1/gis/* endpoints', async () => {
    const app = authedApp();

    const unauthValidate = await request(app)
      .post('/api/v1/gis/validate-geometry')
      .send({ geojson: { type: 'Point', coordinates: [80.5, 16.5] } });
    expect(unauthValidate.status).toBe(401);

    const unauthStats = await request(app)
      .post('/api/v1/gis/spatial-statistics')
      .send({ indicator: 'dei' });
    expect(unauthStats.status).toBe(401);

    const unauthAcc = await request(app)
      .post('/api/v1/gis/accessibility')
      .send({ distanceMethod: 'straight-line-haversine' });
    expect(unauthAcc.status).toBe(401);
  });

  it('validates GeoJSON via POST /api/v1/gis/validate-geometry without silent repair or persistence', async () => {
    const app = authedApp();

    const validRes = await request(app)
      .post('/api/v1/gis/validate-geometry')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        crs: 'EPSG:4326',
        geojson: {
          type: 'Feature',
          id: 'pt-1',
          properties: { name: 'Vijayawada' },
          geometry: { type: 'Point', coordinates: [80.648, 16.5062] },
        },
      });
    expect(validRes.status).toBe(200);
    expect(validRes.body.repaired).toBe(false);
    expect(validRes.body.persisted).toBe(false);
    expect(validRes.body.validation.valid).toBe(true);

    const invalidRes = await request(app)
      .post('/api/v1/gis/validate-geometry')
      .set('Authorization', 'Bearer valid-jwt')
      .send({
        geojson: {
          type: 'Polygon',
          coordinates: [[[80, 16], [81, 16], [81, 17], [80, 17]]], // open ring
        },
      });
    expect(invalidRes.status).toBe(200);
    expect(invalidRes.body.validation.valid).toBe(false);
    expect(invalidRes.body.validation.errors[0].code).toBe('OPEN_POLYGON_RING');
  });

  it('computes spatial statistics, rejects contiguity on illustrative polygons, and enforces permutation caps', async () => {
    const app = authedApp();

    const badPerm = await request(app)
      .post('/api/v1/gis/spatial-statistics')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ indicator: 'dei', permutations: 50000 });
    expect(badPerm.status).toBe(400);

    const contiguityRejected = await request(app)
      .post('/api/v1/gis/spatial-statistics')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ indicator: 'dei', weightingMethod: 'contiguity' });
    expect(contiguityRejected.status).toBe(422);

    const okStats = await request(app)
      .post('/api/v1/gis/spatial-statistics')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ indicator: 'dei', weightingMethod: 'knn', k: 4, permutations: 199, seed: 2026 });
    expect(okStats.status).toBe(200);
    expect(okStats.body.provenance.classification).toBe('ILLUSTRATIVE');
    expect(okStats.body.globalMoran.eligible).toBe(true);
    expect(okStats.body.lisa.units).toHaveLength(26);
    expect(okStats.body.giStar.units).toHaveLength(26);
  });

  it('computes provisional accessibility and rejects unavailable network/travel-time methods', async () => {
    const app = authedApp();

    const netRejected = await request(app)
      .post('/api/v1/gis/accessibility')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ distanceMethod: 'network-shortest-path' });
    expect(netRejected.status).toBe(422);

    const timeRejected = await request(app)
      .post('/api/v1/gis/accessibility')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ distanceMethod: 'travel-time' });
    expect(timeRejected.status).toBe(422);

    const okAcc = await request(app)
      .post('/api/v1/gis/accessibility')
      .set('Authorization', 'Bearer valid-jwt')
      .send({ distanceMethod: 'straight-line-haversine', maxThresholdKm: 250 });
    expect(okAcc.status).toBe(200);
    expect(okAcc.body.report.districts).toHaveLength(26);
    expect(okAcc.body.report.districts.every((d: { scoreStatus: string }) => d.scoreStatus === 'provisional')).toBe(true);
  });

  it('enforces rate limiting on /api/v1/gis routes', async () => {
    const limitedApp = createApp({
      requireAuth: false,
      mlRateLimitMax: 2,
    });
    expect((await request(limitedApp).get('/api/v1/gis/overview')).status).toBe(200);
    expect((await request(limitedApp).get('/api/v1/gis/overview')).status).toBe(200);
    const blocked = await request(limitedApp).get('/api/v1/gis/overview');
    expect(blocked.status).toBe(429);
  });
});
