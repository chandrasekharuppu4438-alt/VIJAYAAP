import ExcelJS from 'exceljs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../server.ts';
import { AP_DISTRICTS } from '../src/data/apDistricts.ts';
import { DATA_SOURCE_REGISTRY } from '../src/data/apSupplemental.ts';
import {
  computeDataQualityScorecard,
  computeWeightedDomainScore,
  OFFICIAL_AP_MANDAL_COUNT,
  OFFICIAL_DAHD_2019_TOTAL,
  QUALITY_SCORE_WEIGHTS,
} from '../src/ingestion/dataQualityEngine.ts';
import {
  computeBufferSha256,
  ModularDataIngestionPipeline,
  normalizeDistrictIdentifier,
} from '../src/ingestion/ingestionPipeline.ts';

const SAMPLE_METADATA = {
  sourceName: 'AP DES Socio-Economic Survey',
  sourceUrl: 'https://desap.ap.gov.in',
  publishingDepartment: 'Directorate of Economics and Statistics, Govt. of AP',
  referenceYear: '2024-25',
  dataCollectionDate: '2026-12-27',
  geographyLevel: '26 Districts',
  units: 'INR Crore / INR per capita',
  originalFileName: 'ap_des_2024_25.csv',
  classification: 'OFFICIAL_VERIFIED' as const,
};

describe('Phase 2 — Official Data Ingestion, Provenance & Quality Engine', () => {
  it('computes the 11-rule Data Quality Scorecard with exact baseline discrepancies', () => {
    const scorecard = computeDataQualityScorecard();

    expect(scorecard.totalDistricts).toBe(26);
    expect(scorecard.totalMandalsReported).toBe(680);
    expect(scorecard.officialMandalsCount).toBe(OFFICIAL_AP_MANDAL_COUNT);
    expect(scorecard.pciMatchedCount).toBe(1);
    expect(scorecard.pciMismatchedCount).toBe(25);
    expect(scorecard.livestock2019OfficialTotal).toBe(OFFICIAL_DAHD_2019_TOTAL);
    expect(scorecard.livestock2019ReportedTotal).toBe(14072700);
    expect(scorecard.overallScore).toBeGreaterThan(0);
    expect(scorecard.overallScore).toBeLessThan(100);
    expect(scorecard.isOfficialCertification).toBe(false);
    expect(scorecard.weights).toEqual(QUALITY_SCORE_WEIGHTS);

    // Deterministic weighted formula verification (30% + 20% + 25% + 25%)
    const expectedWeighted = computeWeightedDomainScore({
      sourceReliability: 30,
      geographyCoverage: 100,
      missingDataScore: 60,
      validationPassRate: 50,
    });
    expect(expectedWeighted).toBe(56.5); // 30*0.30 + 100*0.20 + 60*0.25 + 50*0.25 = 9 + 20 + 15 + 12.5

    // Illustrative domains never receive OFFICIAL_VERIFIED
    for (const dom of scorecard.domainProvenance) {
      expect(dom.classification).not.toBe('OFFICIAL_VERIFIED');
      expect(dom.qualityScore).toBe(computeWeightedDomainScore(dom.dimensions));
    }

    const ruleIds = new Set(scorecard.findings.map((f) => f.ruleId));
    expect(ruleIds.has('boundary_consistency')).toBe(true);
    expect(ruleIds.has('year_consistency')).toBe(true);
    expect(ruleIds.has('cross_source_reconciliation')).toBe(true);
    expect(ruleIds.has('formula_validation')).toBe(true);
    expect(ruleIds.has('historical_continuity')).toBe(true);
    expect(ruleIds.has('source_provenance')).toBe(true);
    expect(DATA_SOURCE_REGISTRY.length).toBeGreaterThanOrEqual(12);
  });

  it('normalizes district aliases and ingests CSV, JSON, and XLSX with SHA-256 duplicate prevention', async () => {
    expect(normalizeDistrictIdentifier('Vizag')).toBe('visakhapatnam');
    expect(normalizeDistrictIdentifier('Kadapa')).toBe('ysr-kadapa');
    expect(normalizeDistrictIdentifier('SPSR Nellore')).toBe('nellore');

    const pipeline = new ModularDataIngestionPipeline();
    const csvPayload = [
      'districtId,districtName,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct,sourceRef,referenceYear',
      'visakhapatnam,Visakhapatnam,210000,189000,450000,42.0,11,8.5,38.0,53.5,AP DES Official,2024-25',
    ].join('\n');

    const csvResult = await pipeline.ingest('csv', csvPayload, SAMPLE_METADATA);
    expect(csvResult.accepted).toBe(true);
    expect(csvResult.sha256).toBe(computeBufferSha256(csvPayload));
    expect(csvResult.report.validRows).toHaveLength(1);

    // Duplicate checksum rejected
    const dupResult = await pipeline.ingest('csv', csvPayload, SAMPLE_METADATA);
    expect(dupResult.accepted).toBe(false);
    expect(dupResult.duplicateChecksum).toBe(true);
    expect(dupResult.error).toBe('DUPLICATE_CHECKSUM');

    // JSON ingestion with district alias
    const jsonPayload = JSON.stringify([
      {
        districtId: 'Kadapa',
        districtName: 'YSR Kadapa',
        gddpCurrentCr: 68500,
        nddpCurrentCr: 61650,
        perCapitaIncomeRs: 215000,
        populationLakhs: 28.67,
        mandals: 36,
        agricultureSharePct: 24.0,
        industrySharePct: 28.0,
        servicesSharePct: 48.0,
        sourceRef: 'AP DES Official',
        referenceYear: '2024-25',
      },
    ]);
    const jsonResult = await pipeline.ingest('json', jsonPayload, {
      ...SAMPLE_METADATA,
      originalFileName: 'ap_des_kadapa.json',
    });
    expect(jsonResult.accepted).toBe(true);
    expect(jsonResult.report.validRows[0].districtId).toBe('ysr-kadapa');

    // XLSX ingestion via ExcelJS
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Districts');
    ws.addRow([
      'districtId',
      'districtName',
      'gddpCurrentCr',
      'nddpCurrentCr',
      'perCapitaIncomeRs',
      'populationLakhs',
      'mandals',
      'agricultureSharePct',
      'industrySharePct',
      'servicesSharePct',
      'sourceRef',
      'referenceYear',
    ]);
    ws.addRow(['tirupati', 'Tirupati', 92000, 82800, 290000, 28.55, 34, 18.0, 32.0, 50.0, 'AP DES', '2024-25']);
    const xlsxBuf = Buffer.from(await wb.xlsx.writeBuffer());
    const xlsxResult = await pipeline.ingest('xlsx', xlsxBuf, {
      ...SAMPLE_METADATA,
      originalFileName: 'ap_des_tirupati.xlsx',
    });
    expect(xlsxResult.accepted).toBe(true);
    expect(xlsxResult.report.validRows[0].districtId).toBe('tirupati');
    expect(pipeline.listHistory()).toHaveLength(3);
  });

  it('rejects invalid units, missing values, and GVA sum mismatches during ingestion', async () => {
    const pipeline = new ModularDataIngestionPipeline();
    const badCsv = [
      'districtId,districtName,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct',
      'srikakulam,Srikakulam,-100,90,180000,22.0,30,40,40,40',
    ].join('\n');

    const res = await pipeline.ingest('csv', badCsv, SAMPLE_METADATA, AP_DISTRICTS);
    expect(res.accepted).toBe(false);
    expect(res.report.invalidRows).toHaveLength(1);
    expect(res.report.invalidRows[0].errors.length).toBeGreaterThanOrEqual(2);
    expect(pipeline.hasChecksum(res.sha256)).toBe(false);

    // Rejects path traversal, null bytes, and extension/format mismatches
    const traversalRes = await pipeline.ingest('csv', badCsv, {
      ...SAMPLE_METADATA,
      originalFileName: '../secret.csv',
    });
    expect(traversalRes.accepted).toBe(false);
    expect(traversalRes.error).toContain('Path traversal');

    const mismatchRes = await pipeline.ingest('csv', badCsv, {
      ...SAMPLE_METADATA,
      originalFileName: 'data.xlsx',
    });
    expect(mismatchRes.accepted).toBe(false);
    expect(mismatchRes.error).toContain('.csv');

    // Rejects unsafe Excel formulas / external links without corrupting state
    const unsafeWb = new ExcelJS.Workbook();
    const unsafeWs = unsafeWb.addWorksheet('Sheet1');
    unsafeWs.addRow(['districtId', 'gddpCurrentCr']);
    unsafeWs.addRow(['visakhapatnam', { formula: 'WEBSERVICE("http://evil.example")', result: 100 }]);
    const unsafeBuf = Buffer.from(await unsafeWb.xlsx.writeBuffer());
    const unsafeRes = await pipeline.ingest('xlsx', unsafeBuf, {
      ...SAMPLE_METADATA,
      originalFileName: 'unsafe.xlsx',
    });
    expect(unsafeRes.accepted).toBe(false);
    expect(unsafeRes.error).toContain('Unsafe Excel formula');
    expect(pipeline.hasChecksum(unsafeRes.sha256)).toBe(false);
  });

  it('serves GET /api/v1/data-quality/scorecard and enforces Admin-only POST /api/v1/data-quality/ingest', async () => {
    const pipeline = new ModularDataIngestionPipeline();
    const app = createApp({
      requireAuth: true,
      ingestionPipeline: pipeline,
      verifyAuthToken: async (token) => {
        if (token === 'admin-jwt') {
          return { uid: 'admin-1', email: 'chandrasekharuppu4438@gmail.com', emailVerified: true, role: 'Admin' };
        }
        if (token === 'analyst-jwt') {
          return { uid: 'analyst-1', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' };
        }
        return null;
      },
    });

    const scorecardRes = await request(app).get('/api/v1/data-quality/scorecard');
    expect(scorecardRes.status).toBe(200);
    expect(scorecardRes.body.success).toBe(true);
    expect(scorecardRes.body.scorecard.totalDistricts).toBe(26);
    expect(scorecardRes.body.scorecard.isOfficialCertification).toBe(false);

    const csvPayload = [
      'districtId,districtName,gddpCurrentCr,nddpCurrentCr,perCapitaIncomeRs,populationLakhs,mandals,agricultureSharePct,industrySharePct,servicesSharePct,sourceRef,referenceYear',
      'guntur,Guntur,115000,103500,310000,33.38,18,22.0,26.0,52.0,AP DES Official,2024-25',
    ].join('\n');

    // Unauthenticated ingest -> 401
    const unauthRes = await request(app)
      .post('/api/v1/data-quality/ingest')
      .send({ format: 'csv', payload: csvPayload, metadata: SAMPLE_METADATA });
    expect(unauthRes.status).toBe(401);

    // Authenticated Analyst (even attempting client role spoofing) -> 403 Forbidden
    const analystRes = await request(app)
      .post('/api/v1/data-quality/ingest')
      .set('Authorization', 'Bearer analyst-jwt')
      .send({ format: 'csv', payload: csvPayload, role: 'Admin', metadata: SAMPLE_METADATA });
    expect(analystRes.status).toBe(403);

    // Path traversal filename -> 400
    const badPathRes = await request(app)
      .post('/api/v1/data-quality/ingest')
      .set('Authorization', 'Bearer admin-jwt')
      .send({
        format: 'csv',
        payload: csvPayload,
        metadata: { ...SAMPLE_METADATA, originalFileName: '../../etc/passwd.csv' },
      });
    expect(badPathRes.status).toBe(400);

    // Valid Admin ingest -> 200, then duplicate -> 409
    const okRes = await request(app)
      .post('/api/v1/data-quality/ingest')
      .set('Authorization', 'Bearer admin-jwt')
      .send({ format: 'csv', payload: csvPayload, metadata: SAMPLE_METADATA });
    expect(okRes.status).toBe(200);
    expect(okRes.body.result.accepted).toBe(true);
    expect(okRes.body.result.safeStorageFileName).toMatch(/^ingest-[a-f0-9]{16}\.csv$/);

    const dupRes = await request(app)
      .post('/api/v1/data-quality/ingest')
      .set('Authorization', 'Bearer admin-jwt')
      .send({ format: 'csv', payload: csvPayload, metadata: SAMPLE_METADATA });
    expect(dupRes.status).toBe(409);
  });
});
