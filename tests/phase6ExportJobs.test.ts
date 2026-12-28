import { describe, expect, it } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../server.ts';
import {
  buildPowerBiSemanticModel,
  rowsToCsv,
} from '../src/bi/semanticExport.ts';
import { AsyncJobManager } from '../src/jobs/jobManager.ts';

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Phase 6 Power BI Semantic Layer, PDF/XLSX Exports, Async Jobs & Observability', () => {
  it('builds a canonical 5-table Power BI Star Schema with SHA-256 hash and formula-safe CSV export', () => {
    const model = buildPowerBiSemanticModel();
    expect(model.datasetSha256).toMatch(/^[a-f0-9]{64}$/);
    expect(model.tables.dim_district).toHaveLength(26);
    expect(model.tables.fact_district_economy).toHaveLength(26);
    expect(model.tables.fact_livestock_13).toHaveLength(13);
    expect(model.tables.bridge_crosswalk).toHaveLength(13);
    expect(model.tables.dim_policy).toHaveLength(6);
    expect(model.relationships.length).toBeGreaterThanOrEqual(2);

    // CSV formula-injection protection
    const csv = rowsToCsv([
      { Name: '=CMD|calc', Value: 100, Note: '+HYPERLINK("http://evil")' },
    ]);
    expect(csv).toContain("'=CMD|calc");
    expect(csv).toContain("'+HYPERLINK");
  });

  it('serves Power BI semantic model, allowlisted table feeds (JSON & CSV), and Power Query M template', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const modelRes = await request(app).get('/api/v1/bi/semantic-model');
    expect(modelRes.status).toBe(200);
    expect(modelRes.body.success).toBe(true);
    expect(modelRes.headers['x-dataset-sha256']).toMatch(/^[a-f0-9]{64}$/);
    expect(modelRes.body.tables.fact_district_economy).toHaveLength(26);

    const csvRes = await request(app).get('/api/v1/bi/tables/fact_district_economy?format=csv');
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('DistrictKey,ReferenceYear,GDDP_Current_Cr');
    expect(csvRes.text).toContain('visakhapatnam');

    const badTableRes = await request(app).get('/api/v1/bi/tables/users_passwords');
    expect(badTableRes.status).toBe(400);

    const mRes = await request(app).get('/api/v1/bi/powerbi-template.m');
    expect(mRes.status).toBe(200);
    expect(mRes.headers['content-disposition']).toContain('vijayaap-powerbi-connector.m');
    expect(mRes.text).toContain('VIJAYAAP');
    expect(mRes.text).toContain('Web.Contents');
    expect(mRes.text).toContain('/api/v1/bi/semantic-model');
  });

  it('generates valid binary PDF executive brief and rejects invalid districtId', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const badRes = await request(app).get('/api/v1/export/brief.pdf?districtId=not-real');
    expect(badRes.status).toBe(400);

    const pdfRes = await request(app)
      .get('/api/v1/export/brief.pdf?districtId=visakhapatnam')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.headers['x-content-sha256']).toMatch(/^[a-f0-9]{64}$/);
    const buf = pdfRes.body as Buffer;
    expect(buf.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buf.length).toBeGreaterThan(2000);

    const customPdfRes = await request(app)
      .get('/api/v1/export/brief.pdf?districtId=tirupati&includeForecast=false&includePolicies=true&horizon=8')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(customPdfRes.status).toBe(200);
    expect((customPdfRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const badHorizonRes = await request(app).get('/api/v1/export/brief.pdf?districtId=tirupati&horizon=99');
    expect(badHorizonRes.status).toBe(400);
  });

  it('generates a parseable 5-sheet Excel (.xlsx) workbook with real district & livestock rows', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const badRegion = await request(app).get('/api/v1/export/workbook.xlsx?region=Mars');
    expect(badRegion.status).toBe(400);

    const xlsxRes = await request(app)
      .get('/api/v1/export/workbook.xlsx?region=All')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });

    expect(xlsxRes.status).toBe(200);
    expect(xlsxRes.headers['content-type']).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(xlsxRes.headers['x-content-sha256']).toMatch(/^[a-f0-9]{64}$/);

    const buf = xlsxRes.body as Buffer;
    // ZIP magic bytes PK\x03\x04
    expect(buf[0]).toBe(0x50);
    expect(buf[1]).toBe(0x4b);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);
    const sheetNames = wb.worksheets.map((ws) => ws.name);
    expect(sheetNames).toEqual([
      'Executive_Summary',
      'District_Metrics',
      'PowerBI_Fact_Economy',
      'Historical_Livestock_13',
      'Governance_Provenance',
    ]);
    // Header + 26 districts = 27 rows
    expect(wb.getWorksheet('District_Metrics')?.rowCount).toBe(27);
    // Header + 13 original districts = 14 rows
    expect(wb.getWorksheet('Historical_Livestock_13')?.rowCount).toBe(14);
  });

  it('executes server-authoritative async compute jobs and exposes Prometheus /api/v1/metrics', async () => {
    const manager = new AsyncJobManager();
    const app = createApp({ jobManager: manager });

    // Validation guards
    expect((await request(app).post('/api/v1/jobs').send({ type: 'drop-table' })).status).toBe(400);
    expect((await request(app).get('/api/v1/jobs/invalid-id')).status).toBe(400);
    expect((await request(app).get('/api/v1/jobs/job-000000000000')).status).toBe(404);

    // Submit bi-refresh job and wait for completion
    const biRes = await request(app).post('/api/v1/jobs').send({ type: 'bi-refresh' });
    expect(biRes.status).toBe(202);
    const biJobId = biRes.body.job.id as string;

    // Submit 1000-trial Monte Carlo batch job
    const mcRes = await request(app).post('/api/v1/jobs').send({
      type: 'monte-carlo-batch',
      districtId: 'tirupati',
      sectorId: 'manufacturing',
      iterations: 1000,
      seed: 2026,
    });
    expect(mcRes.status).toBe(202);
    const mcJobId = mcRes.body.job.id as string;

    // Poll until both jobs finish
    for (let i = 0; i < 40; i++) {
      const biJob = manager.getJob(biJobId);
      const mcJob = manager.getJob(mcJobId);
      if (biJob?.status === 'completed' && mcJob?.status === 'completed') break;
      await waitMs(25);
    }

    const doneBi = await request(app).get(`/api/v1/jobs/${biJobId}`);
    expect(doneBi.status).toBe(200);
    expect(doneBi.body.job.status).toBe('completed');
    expect(doneBi.body.job.progressPct).toBe(100);
    expect(doneBi.body.job.result.datasetSha256).toMatch(/^[a-f0-9]{64}$/);

    const doneMc = await request(app).get(`/api/v1/jobs/${mcJobId}`);
    expect(doneMc.status).toBe(200);
    expect(doneMc.body.job.status).toBe('completed');
    expect(doneMc.body.job.result.iterations).toBe(1000);
    expect(Number.isFinite(doneMc.body.job.result.meanNpvCr)).toBe(true);

    // Prometheus metrics check
    const metricsRes = await request(app).get('/api/v1/metrics');
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers['content-type']).toContain('text/plain');
    expect(metricsRes.text).toContain('ap_econ_http_requests_total');
    expect(metricsRes.text).toContain('ap_econ_jobs_completed_total 2');
    expect(metricsRes.text).not.toContain('GEMINI_API_KEY');
  });
});
