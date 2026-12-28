import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { generateCabinetDossierPdfBuffer } from '../src/bi/semanticExport.ts';
import { createApp } from '../server.ts';
import { AsyncJobManager } from '../src/jobs/jobManager.ts';

describe('Phase 10 Statewide Multi-Page Executive Cabinet Dossier PDF Generator & API', () => {
  it('renders a valid 4-page binary PDF dossier with SHA-256 hash when spotlight is enabled', async () => {
    const res = await generateCabinetDossierPdfBuffer({
      totalBudgetCr: 30000,
      allocationStrategy: 'regional_convergence',
      equityWeight: 0.85,
      shockPreset: 'bay_cyclone',
      spatialContagionRho: 0.3,
      spotlightDistrictId: 'visakhapatnam',
      includeSpotlightPage: true,
    });

    expect(res.pageCount).toBe(4);
    expect(res.sha256).toMatch(/^[a-f0-9]{64}$/);
    expect(res.filename).toBe('vijayaap-cabinet-dossier-regional_convergence-bay_cyclone.pdf');
    expect(res.buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
    expect(res.buffer.length).toBeGreaterThan(3000);
  });

  it('renders a valid 3-page binary PDF dossier when spotlight page is omitted', async () => {
    const res = await generateCabinetDossierPdfBuffer({
      totalBudgetCr: 20000,
      allocationStrategy: 'growth_frontier',
      shockPreset: 'rayalaseema_drought',
      includeSpotlightPage: false,
    });

    expect(res.pageCount).toBe(3);
    expect(res.buffer.subarray(0, 5).toString('utf8')).toBe('%PDF-');
  });

  it('serves validated POST /api/v1/export/cabinet-dossier.pdf and rejects out-of-range budgets or bad district IDs', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const okRes = await request(app)
      .post('/api/v1/export/cabinet-dossier.pdf')
      .send({
        totalBudgetCr: 25000,
        allocationStrategy: 'balanced_pareto',
        shockPreset: 'export_freight_shock',
        spotlightDistrictId: 'tirupati',
        includeSpotlightPage: true,
      });

    expect(okRes.status).toBe(200);
    expect(okRes.headers['content-type']).toContain('application/pdf');
    expect(okRes.headers['x-content-sha256']).toMatch(/^[a-f0-9]{64}$/);
    expect(okRes.headers['x-page-count']).toBe('4');
    expect(Buffer.isBuffer(okRes.body)).toBe(true);
    expect(okRes.body.subarray(0, 5).toString('utf8')).toBe('%PDF-');

    const badBudget = await request(app)
      .post('/api/v1/export/cabinet-dossier.pdf')
      .send({ totalBudgetCr: 9999999 });
    expect(badBudget.status).toBe(400);

    const badDistrict = await request(app)
      .post('/api/v1/export/cabinet-dossier.pdf')
      .send({ spotlightDistrictId: 'not-a-district' });
    expect(badDistrict.status).toBe(400);
  });
});
