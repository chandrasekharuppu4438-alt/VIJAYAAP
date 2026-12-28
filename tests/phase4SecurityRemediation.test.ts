import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';

const PROTECTED_COMPUTE_POST_ROUTES = [
  '/api/v1/optimize/budget',
  '/api/v1/stress-test',
  '/api/v1/policy/incentive-roi',
  '/api/v1/vision2047/statewide',
  '/api/v1/portfolio/optimize',
  '/api/v1/logistics/optimize',
  '/api/v1/dairy/simulate',
  '/api/v1/fiscal/sustainability',
  '/api/v1/energy/grid-transition',
  '/api/v1/workforce/dividend',
] as const;

describe('Phase 4 Security Remediation — SEC-01 & SEC-02 Regression Suite', () => {
  const createAuthedApp = () =>
    createApp({
      requireAuth: true,
      mlRateLimitMax: 200,
      apiRateLimitMax: 200,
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

  it('SEC-01: enforces requireFirebaseAuth (401 missing/invalid, 200 valid) across all 10 compute POST routes', async () => {
    const app = createAuthedApp();

    for (const route of PROTECTED_COMPUTE_POST_ROUTES) {
      const missing = await request(app).post(route).send({});
      expect(missing.status, `${route} missing token`).toBe(401);

      const invalid = await request(app)
        .post(route)
        .set('Authorization', 'Bearer invalid-token')
        .send({});
      expect(invalid.status, `${route} invalid token`).toBe(401);

      const authed = await request(app)
        .post(route)
        .set('Authorization', 'Bearer analyst-token')
        .send({});
      expect(authed.status, `${route} valid token`).toBe(200);
      expect(authed.body.success).toBe(true);
    }
  });

  it('SEC-01: preserves Zod input validation on protected compute POST routes', async () => {
    const app = createAuthedApp();
    const badBudget = await request(app)
      .post('/api/v1/optimize/budget')
      .set('Authorization', 'Bearer analyst-token')
      .send({ totalBudgetCr: -500 });
    expect(badBudget.status).toBe(400);
  });

  it('SEC-02: keeps ordinary API routes capped at 64 KB while allowing >64 KB <=2 MB Admin ingestion', async () => {
    const app = createAuthedApp();

    // > 64 KB on ordinary compute route must fail with 413
    const oversizedStandard = await request(app)
      .post('/api/v1/optimize/budget')
      .set('Authorization', 'Bearer analyst-token')
      .send({ padding: 'x'.repeat(80 * 1024) });
    expect(oversizedStandard.status).toBe(413);

    // Build a valid > 64 KB (~100 KB) GeoJSON FeatureCollection for GIS ingestion
    const features = Array.from({ length: 450 }, (_, i) => ({
      type: 'Feature',
      id: `visakhapatnam`,
      properties: { id: `pt-${i}`, name: `Point ${i}`, note: 'a'.repeat(120) },
      geometry: {
        type: 'Point',
        coordinates: [83.2 + (i % 10) * 0.001, 17.7 + Math.floor(i / 10) * 0.001],
      },
    }));
    // Ensure unique feature ids
    features.forEach((f, idx) => {
      f.id = `pt-${idx}`;
    });
    const largeGeoJson = JSON.stringify({ type: 'FeatureCollection', features });
    expect(Buffer.byteLength(largeGeoJson, 'utf8')).toBeGreaterThan(64 * 1024);

    const ingestBody = {
      format: 'geojson',
      payload: largeGeoJson,
      metadata: {
        layerId: 'layer-ports-ap',
        datasetName: 'Large (>64KB) Valid GeoJSON',
        sourceName: 'APMB',
        sourceType: 'analytical_estimated',
        administrativeLevel: 'hub',
        crs: 'EPSG:4326',
        originalFileName: 'large_ports.geojson',
        license: 'Public',
      },
    };

    // Analyst blocked (403)
    const analystRes = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer analyst-token')
      .send(ingestBody);
    expect(analystRes.status).toBe(403);

    // Admin succeeds (200) for > 64 KB within 2 MB limit
    const adminRes = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer admin-token')
      .send(ingestBody);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.report.accepted).toBe(true);
    expect(adminRes.body.report.featureCount).toBe(450);

    // Oversized > 3 MB ingestion request rejected with 413
    const tooLargeIngest = await request(app)
      .post('/api/v1/gis/ingest')
      .set('Authorization', 'Bearer admin-token')
      .send({
        ...ingestBody,
        payload: 'x'.repeat(3.2 * 1024 * 1024),
      });
    expect(tooLargeIngest.status).toBe(413);
  });
});
