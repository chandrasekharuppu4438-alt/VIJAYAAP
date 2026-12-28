import { describe, expect, it } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { createApp } from '../server.ts';
import { AP_DISTRICTS } from '../src/data/apDistricts.ts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics.ts';
import {
  buildPowerBiSemanticModel,
  generateCabinetDossierPdfBuffer,
  generateDistrictBriefPdfBuffer,
  generateExecutiveWorkbookBuffer,
} from '../src/bi/semanticExport.ts';
import { hybridSearchRag } from '../src/ai/ragEngine.ts';
import {
  runMultiTurnAgenticStream,
  verifyResponseCitationsAndNumbers,
  type OrchestratorAiClientLike,
} from '../src/ai/orchestrator.ts';

describe('VIJAYAAP Client Delivery Verification Suite', () => {
  it('serves /api/v1/health and /api/v1/ready with VIJAYAAP identity and zero secret leakage', async () => {
    const app = createApp();

    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');
    expect(health.body.product).toContain('VIJAYAAP');
    expect(health.body.districtsCount).toBe(26);

    const ready = await request(app).get('/api/v1/ready');
    expect(ready.status).toBe(200);
    expect(ready.body.ready).toBe(true);
    expect(ready.body.product).toContain('VIJAYAAP');
    expect(ready.body.checks.districtsLoaded).toBe(true);
    expect(ready.body.checks.ragIndexReady).toBe(true);
    expect(typeof ready.body.checks.geminiConfigured).toBe('boolean');
    expect(JSON.stringify(ready.body)).not.toContain('AIza');
  });

  it('provides graceful deterministic Hybrid RAG fallback on SSE chat when GEMINI_API_KEY is missing', async () => {
    const app = createApp({
      aiClientFactory: () => {
        throw new Error('GEMINI_API_KEY_MISSING');
      },
    });

    const res = await request(app)
      .post('/api/v1/ai/chat/stream')
      .send({
        messages: [{ role: 'user', content: 'Summarize Visakhapatnam GDDP and industrial policies' }],
        selectedDistrictId: 'visakhapatnam',
        language: 'en',
      });

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('text/event-stream');
    expect(res.text).toContain('event: sources');
    expect(res.text).toContain('event: token');
    expect(res.text).toContain('VIJAYAAP Offline Grounded Brief');
    expect(res.text).toContain('SOI/APSAC');
    expect(res.text).toContain('event: verified');
    expect(res.text).toContain('event: done');
  });

  it('embeds VIJAYAAP branding, reporting period, and explicit external limitations across exports', async () => {
    const model = buildPowerBiSemanticModel();
    expect(model.product).toContain('VIJAYAAP');

    const pdf = await generateDistrictBriefPdfBuffer('visakhapatnam');
    expect(pdf.filename).toBe('vijayaap-district-brief-visakhapatnam.pdf');
    expect(pdf.buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const dossier = await generateCabinetDossierPdfBuffer({
      spotlightDistrictId: 'tirupati',
      includeSpotlightPage: true,
    });
    expect(dossier.filename).toContain('vijayaap-cabinet-dossier-');
    expect(dossier.pageCount).toBe(4);

    const xlsx = await generateExecutiveWorkbookBuffer('All');
    expect(xlsx.filename).toBe('vijayaap-executive-workbook-all.xlsx');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(xlsx.buffer as unknown as ArrayBuffer);
    const summarySheet = wb.getWorksheet('Executive_Summary');
    expect(String(summarySheet?.getCell('A1').value)).toContain('VIJAYAAP');
    const sheetText = JSON.stringify(summarySheet?.getSheetValues() ?? []);
    expect(sheetText).toContain('SOI/APSAC');
    expect(sheetText).toContain('26-district livestock disaggregation');
    expect(sheetText).toContain('district-level fiscal actuals');
  });

  it('maintains strict 26-district analytical consistency with zero NaN/Infinity values', () => {
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    expect(analytics).toHaveLength(26);

    const ranks = new Set(analytics.map((a) => a.rank));
    expect(ranks.size).toBe(26);
    for (let r = 1; r <= 26; r++) {
      expect(ranks.has(r)).toBe(true);
    }

    for (const row of analytics) {
      expect(Number.isFinite(row.deiScore)).toBe(true);
      expect(row.deiScore).toBeGreaterThan(0);
      expect(row.deiScore).toBeLessThanOrEqual(100);
      expect(Number.isFinite(row.diversificationScore)).toBe(true);
      expect(Number.isFinite(row.compositeRiskScore)).toBe(true);
      const sectorSum =
        row.district.agricultureSharePct +
        row.district.industrySharePct +
        row.district.servicesSharePct;
      expect(sectorSum).toBeGreaterThanOrEqual(99);
      expect(sectorSum).toBeLessThanOrEqual(101);
    }
  });

  it('grounds 100% of verified Visakhapatnam 2024–25 figures while flagging ungrounded claims', () => {
    const chunks = hybridSearchRag({
      query: 'Visakhapatnam GDDP and rank',
      topK: 6,
      selectedDistrictId: 'visakhapatnam',
    });

    const groundedAnswer =
      'In the 2024–25 calibrated analytical baseline ([DS-001]), Visakhapatnam (11 mandals) records GDDP Current ₹1,28,400 Cr, Constant ₹82,450 Cr, NDDP ₹1,15,560 Cr, Per Capita Income ₹4,21,800, Real Growth 9.8% (5-yr CAGR 9.4%), Services 55.4%, Industry 38.4%, Agriculture 6.2%, DEI 84.4/100 (Rank #1/26), Port/Rail Access 98/100, Literacy 82.4%, Urbanisation 84.6%, and Composite Risk 8.7/100. Post-April 2022 26-district reorganisation ([CW-03], [DS-007]); policy [POL-IT-2024].';
    const report = verifyResponseCitationsAndNumbers(groundedAnswer, chunks, []);
    expect(report.totalNumericMentions).toBeGreaterThanOrEqual(16);
    expect(report.groundedNumbersCount).toBe(report.totalNumericMentions);
    expect(report.ungroundedNumbers).toEqual([]);
    expect(report.groundingStatus).toBe('verified');

    const fabricatedAnswer =
      'Visakhapatnam GDDP is ₹1,28,400 Cr and unverified sovereign reserve is ₹9,99,999 Cr with fake rate 77.7%.';
    const flagged = verifyResponseCitationsAndNumbers(fabricatedAnswer, chunks, []);
    expect(flagged.ungroundedNumbers).toContain('999999');
    expect(flagged.ungroundedNumbers).toContain('77.7');
  });

  it('accumulates streaming step.start/step.delta/step.stop tool calls across rounds cleanly', async () => {
    let callCount = 0;
    const mockAi: OrchestratorAiClientLike = {
      interactions: {
        create: async () => {
          callCount += 1;
          if (callCount === 1) {
            return (async function* () {
              yield { event_type: 'step.start', index: 0, step: { type: 'thought' } };
              yield { event_type: 'step.delta', index: 0, delta: { signature: 'sig-abc' } };
              yield { event_type: 'step.stop', index: 0 };
              yield {
                event_type: 'step.start',
                index: 1,
                step: { id: 'call_1', type: 'function_call', name: 'query_district_analytics', arguments: {} },
              };
              yield {
                event_type: 'step.delta',
                index: 1,
                delta: { type: 'arguments_delta', arguments: '{"districtIds":["visakhapatnam"]}' },
              };
              yield { event_type: 'step.stop', index: 1 };
              yield { event_type: 'interaction.completed', interaction: { id: 'int-1' } };
            })();
          }
          return (async function* () {
            yield {
              event_type: 'step.delta',
              index: 0,
              delta: { type: 'text', text: 'Visakhapatnam 2024–25 GDDP is ₹1,28,400 Cr (DEI 84.4/100, Rank #1/26) [DS-001].' },
            };
            yield { event_type: 'interaction.completed', interaction: { id: 'int-2' } };
          })();
        },
      },
    };

    const toolResults: string[] = [];
    const tokens: string[] = [];
    const out = await runMultiTurnAgenticStream({
      ai: mockAi,
      messages: [{ role: 'user', content: 'What is Visakhapatnam GDDP and rank?' }],
      selectedDistrictId: 'visakhapatnam',
      language: 'en',
      timeoutMs: 10000,
      handlers: {
        onSources: () => {},
        onToolStart: () => {},
        onToolResult: (p) => toolResults.push(p.name),
        onToken: (t) => tokens.push(t),
        onVerified: () => {},
      },
    });

    expect(callCount).toBe(2);
    expect(toolResults).toEqual(['query_district_analytics']);
    expect(tokens.join('')).toContain('1,28,400');
    expect(out.verification.groundedNumbersCount).toBe(out.verification.totalNumericMentions);
    expect(out.verification.ungroundedNumbers).toEqual([]);
  });
});
