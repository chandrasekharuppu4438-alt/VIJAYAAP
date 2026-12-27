import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { performance } from 'node:perf_hooks';
import ExcelJS from 'exceljs';
import { createApp } from '../server';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { INVESTMENT_SECTORS } from '../src/data/apSupplemental';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import { buildExecutiveKpiOverview, buildExecutiveDataQualitySummary } from '../src/data/unified/executiveIntelligence';
import { buildDistrictProfile, computeConfigurableBenchmark, DEFAULT_BENCHMARK_CONFIG } from '../src/data/unified/districtComparator';
import { defaultGisLayerService } from '../src/gis/gisLayerService';
import { runRollingOriginForecastEvaluation } from '../src/ml/rollingForecast';
import { MODEL_REGISTRY } from '../src/ml/modelRegistry';
import { DIGITAL_TWIN_SCENARIOS, runDeterministic2047Scenario, run2047ScenarioMonteCarlo } from '../src/data/unified/digitalTwin2047';
import { buildInvestmentOpportunityRegistry, computeNominalVsRealProjectMetrics, evaluateDistrictSuitability, evaluatePolicyRoiWithCounterfactual } from '../src/data/unified/investmentIntelligence';
import { buildBiReport, exportBiReportCsv, exportBiReportHtml, runBoundedBiBatch } from '../src/data/unified/biAnalyticsEngine';

describe('Phase 4 Workstream K — Full-Stack API & 12-Workspace E2E Integration', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  const app = createApp({
    requireAuth: true,
    apiRateLimitMax: 200,
    mlRateLimitMax: 200,
    exportRateLimitMax: 100,
    aiRateLimitMax: 50,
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

  it('validates public, authenticated, and Admin HTTP API endpoints with real timings', async () => {
    const t0 = performance.now();
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const districts = await request(app).get('/api/v1/districts');
    expect(districts.status).toBe(200);
    expect(districts.body.data).toHaveLength(26);

    const scorecard = await request(app).get('/api/v1/data-quality/scorecard');
    expect(scorecard.status).toBe(200);
    expect(scorecard.body.scorecard.officialMandalsCount).toBe(679);

    const biModel = await request(app).get('/api/v1/bi/semantic-model');
    expect(biModel.status).toBe(200);
    expect(Object.keys(biModel.body.tables)).toHaveLength(5);

    const pq = await request(app).get('/api/v1/bi/powerbi-template.m');
    expect(pq.status).toBe(200);
    expect(pq.text).toContain('fact_district_economy');

    // Authenticated PDF & XLSX binary export verification
    const pdfRes = await request(app)
      .get('/api/v1/export/brief.pdf?districtId=visakhapatnam')
      .set('Authorization', 'Bearer analyst-token');
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(Buffer.from(pdfRes.body).subarray(0, 4).toString('ascii')).toBe('%PDF');

    const xlsxRes = await request(app)
      .get('/api/v1/export/workbook.xlsx')
      .set('Authorization', 'Bearer analyst-token')
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(xlsxRes.status).toBe(200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsxRes.body as unknown as Parameters<typeof wb.xlsx.load>[0]);
    expect(wb.worksheets.length).toBeGreaterThanOrEqual(4);

    const elapsedMs = performance.now() - t0;
    expect(elapsedMs).toBeLessThan(10000);
  });

  it('validates E2E workflows across Executive, Comparator, GIS, Digital Twin, Investment, ML, and BI', () => {
    // 1. Executive
    const execKpis = buildExecutiveKpiOverview(analytics, {
      districtId: 'all',
      sector: 'all',
      indicatorId: 'all',
      referencePeriod: '2024-25',
      provenance: 'all',
    });
    expect(execKpis).toHaveLength(12);
    expect(buildExecutiveDataQualitySummary().missingIndicatorsCount).toBeGreaterThan(0);

    // 2. Comparator
    const profile = buildDistrictProfile('vizag', analytics);
    expect(profile?.canonicalId).toBe('visakhapatnam');
    const bench = computeConfigurableBenchmark(
      analytics,
      ['visakhapatnam', 'tirupati', 'ntr'],
      DEFAULT_BENCHMARK_CONFIG
    );
    expect(bench.statisticallyDefensible).toBe(true);

    // 3. GIS
    expect(defaultGisLayerService.getAvailabilitySummary().totalRegistered).toBe(17);

    // 4. Digital Twin
    const twin = runDeterministic2047Scenario(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.accelerated_development
    );
    const mc = run2047ScenarioMonteCarlo(
      analytics,
      'visakhapatnam',
      DIGITAL_TWIN_SCENARIOS.accelerated_development,
      { seed: 2047, iterations: 100 }
    );
    expect(mc.p10Gddp2047Cr).toBeLessThanOrEqual(mc.p90Gddp2047Cr);
    expect(twin.sectoral2047.reconciledTotalCr).toBeGreaterThan(0);

    // 5. Investment & Policy
    expect(buildInvestmentOpportunityRegistry(analytics).length).toBeGreaterThan(0);
    expect(evaluateDistrictSuitability('visakhapatnam', analytics).definitiveRankingEligible).toBe(false);
    expect(computeNominalVsRealProjectMetrics(INVESTMENT_SECTORS[0].defaultProject).realNpvCr).toBeGreaterThan(0);
    expect(evaluatePolicyRoiWithCounterfactual(analytics, 'visakhapatnam', INVESTMENT_SECTORS[0].id).observedImpactNote).toContain('UNAVAILABLE');

    // 6. AI/ML
    expect(MODEL_REGISTRY.length).toBeGreaterThanOrEqual(9);
    expect(runRollingOriginForecastEvaluation(analytics, 'visakhapatnam').status).toBe('experimental');

    // 7. BI Reports & Batch
    const rpt = buildBiReport({ templateId: 'state_economic_performance' });
    expect(exportBiReportCsv(rpt)).toContain(rpt.datasetVersion);
    expect(exportBiReportHtml(rpt)).toContain('<!DOCTYPE html>');
    expect(runBoundedBiBatch(analytics, ['visakhapatnam', 'ntr']).succeededCount).toBe(2);
  });
});
