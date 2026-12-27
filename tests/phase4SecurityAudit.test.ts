import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';
import { exportBiReportCsv, exportBiReportHtml, buildBiReport } from '../src/data/unified/biAnalyticsEngine';

describe('Phase 4 Workstream J — Comprehensive Security Audit Regression Suite', () => {
  const createAuthedApp = () =>
    createApp({
      requireAuth: true,
      mlRateLimitMax: 100,
      aiRateLimitMax: 10,
      exportRateLimitMax: 50,
      verifyAuthToken: async (token: string) => {
        if (token === 'admin-token') {
          return { uid: 'u-admin', email: 'admin@ap.gov.in', emailVerified: true, role: 'Admin' };
        }
        if (token === 'analyst-token') {
          return { uid: 'u-analyst', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' };
        }
        if (token === 'unverified-token') {
          return { uid: 'u-unv', email: 'unv@ap.gov.in', emailVerified: false, role: 'Analyst' };
        }
        return null; // covers invalid & expired tokens
      },
    });

  it('rejects missing, invalid, expired, and unverified-email tokens on protected endpoints', async () => {
    const app = createAuthedApp();
    expect((await request(app).post('/api/v1/jobs').send({ type: 'bi-refresh' })).status).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/jobs')
          .set('Authorization', 'Bearer expired-or-invalid')
          .send({ type: 'bi-refresh' })
      ).status
    ).toBe(401);
    expect(
      (
        await request(app)
          .post('/api/v1/jobs')
          .set('Authorization', 'Bearer unverified-token')
          .send({ type: 'bi-refresh' })
      ).status
    ).toBe(403);
  });

  it('blocks Analyst vertical privilege escalation on Admin-only ingestion and assessment endpoints', async () => {
    const app = createAuthedApp();
    expect(
      (
        await request(app)
          .post('/api/v1/gis/quality/assess')
          .set('Authorization', 'Bearer analyst-token')
          .send({})
      ).status
    ).toBe(403);

    expect(
      (
        await request(app)
          .post('/api/v1/data-quality/ingest')
          .set('Authorization', 'Bearer analyst-token')
          .send({ format: 'csv', payload: 'a,b', metadata: {} })
      ).status
    ).toBe(403);
  });

  it('blocks unauthorized PDF and XLSX exports and enforces production auth config', async () => {
    const app = createAuthedApp();
    expect((await request(app).get('/api/v1/export/brief.pdf?districtId=visakhapatnam')).status).toBe(
      401
    );
    expect((await request(app).get('/api/v1/export/workbook.xlsx')).status).toBe(401);
    expect(
      (await request(app).post('/api/v1/export/cabinet-dossier.pdf').send({})).status
    ).toBe(401);

    expect(() => createApp({ nodeEnv: 'production' })).toThrow(/SECURITY_CONFIG_ERROR/);
  });

  it('neutralizes CSV formula injection and HTML XSS in BI exports', () => {
    const report = buildBiReport({
      templateId: 'state_economic_performance',
      userNotes: '=HYPERLINK("http://evil.example") <img src=x onerror=alert(1)>',
    });
    const csv = exportBiReportCsv(report);
    const html = exportBiReportHtml(report);

    expect(csv).not.toContain('=HYPERLINK');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;img src=x');
  });
});
