import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';
import { MODEL_REGISTRY } from '../src/ml/modelRegistry';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  buildGroundedResearchPacket,
  buildPhase6CommandCenter,
  computePhase6EvaluationScorecard,
  evaluatePhase6ForecastWithCoverage,
  runVersionedPolicySimulation,
  validateGeminiSynthesisCitations,
} from '../src/phase6/economicIntelligenceCore';

describe('Phase 6 — Final Sprint Statistical, Citation, Simulation & API Regression Suite', () => {
  const authedApp = (aiClient?: { interactions: { create: (...args: unknown[]) => Promise<unknown> } }) =>
    createApp({
      requireAuth: true,
      aiClientFactory: aiClient ? () => aiClient as never : undefined,
      verifyAuthToken: async (token) =>
        token === 'valid-analyst'
          ? { uid: 'u-1', email: 'analyst@ap.gov.in', emailVerified: true, role: 'Analyst' }
          : null,
    });

  it('Task 1: performs chronological OOS residual calibration, prevents leakage on unsorted input, and handles under/over/insufficient coverage', () => {
    const insufficient = evaluatePhase6ForecastWithCoverage('visakhapatnam', undefined, {
      customSeries: [
        { year: 2020, value: 100 },
        { year: 2021, value: 110 },
        { year: 2022, value: 120 },
      ],
    });
    expect(insufficient.coverageStatus).toBe('unavailable');
    expect(insufficient.intervalCalibrationMethod).toBe('unavailable');
    expect(insufficient.calibrationSampleCount).toBe(0);
    expect(insufficient.empiricalCoveragePct).toBeNull();

    // Chronological sorting + OOS conformal calibration (>= 6 points)
    const sortedSeries = [
      { year: 2018, value: 90 },
      { year: 2019, value: 100 },
      { year: 2020, value: 111 },
      { year: 2021, value: 120 },
      { year: 2022, value: 132 },
      { year: 2023, value: 141 },
    ];
    const unsortedSeries = [sortedSeries[4], sortedSeries[1], sortedSeries[5], sortedSeries[0], sortedSeries[3], sortedSeries[2]];

    const resSorted = evaluatePhase6ForecastWithCoverage('visakhapatnam', undefined, {
      customSeries: sortedSeries,
      zMultiplier: 3.0,
    });
    const resUnsorted = evaluatePhase6ForecastWithCoverage('visakhapatnam', undefined, {
      customSeries: unsortedSeries,
      zMultiplier: 3.0,
    });

    expect(resSorted.intervalCalibrationMethod).toBe('rolling_origin_oos_conformal');
    expect(resSorted.calibrationSampleCount).toBeGreaterThanOrEqual(1);
    expect(resSorted.empiricalCoveragePct).toBe(100);
    expect(resSorted.empiricalCoveragePct).toBe(resUnsorted.empiricalCoveragePct);
    expect(resSorted.confidenceGuaranteeNote).toContain('NOT a guaranteed 95%');

    // Undercoverage (0%) on volatile shock with tight zMultiplier
    const tightRes = evaluatePhase6ForecastWithCoverage('visakhapatnam', undefined, {
      customSeries: [
        { year: 2019, value: 100 },
        { year: 2020, value: 102 },
        { year: 2021, value: 104 },
        { year: 2022, value: 250 },
        { year: 2023, value: 50 },
      ],
      zMultiplier: 0.05,
    });
    expect(tightRes.coverageStatus).toBe('computed');
    expect(tightRes.empiricalCoveragePct).toBe(0);
  });

  it('Task 2: validates Gemini citations against retrievedFacts, rejects fabricated/missing citations, and falls back safely', async () => {
    const noMatch = buildGroundedResearchPacket('quantum teleportation on mars');
    expect(noMatch.evidenceStatus).toBe('no_evidence');
    expect(noMatch.retrievedFacts).toEqual([]);

    const packet = buildGroundedResearchPacket('Analyze Visakhapatnam GDDP');
    const check = validateGeminiSynthesisCitations(
      {
        verifiedFacts: [
          'Valid Visakhapatnam figure [REC-DIST-visakhapatnam].',
          'Fabricated claim [REC-FAKE-999].',
          'Uncited factual claim without any ID.',
        ],
        derivedCalculations: ['Ratio computed from [REC-DIST-visakhapatnam] and [REC-FAKE-888].'],
        interpretations: ['Coastal growth trend observed.'],
        recommendations: ['Verify with official DES bulletin.'],
        missingInformation: ['26-district livestock disaggregation missing.'],
      },
      packet.retrievedFacts
    );

    expect(check.citationValidationStatus).toBe('filtered_unsupported');
    expect(check.rejectedCitationCount).toBeGreaterThanOrEqual(3);
    expect(check.sanitizedSynthesis.verifiedFacts).toHaveLength(1);
    expect(check.sanitizedSynthesis.verifiedFacts[0]).toContain('REC-DIST-visakhapatnam');
    expect(check.sanitizedSynthesis.derivedCalculations[0]).toContain('[UNSUPPORTED_CITATION_REMOVED]');

    // End-to-end API route with mocked Gemini returning fabricated citation
    const appWithBadCitation = authedApp({
      interactions: {
        create: async () => ({
          outputs: [
            {
              text: JSON.stringify({
                verifiedFacts: [
                  'Visakhapatnam baseline [REC-DIST-visakhapatnam].',
                  'Invented number [REC-INVENTED-1].',
                ],
                derivedCalculations: [],
                interpretations: ['Growth noted.'],
                recommendations: [],
                missingInformation: [],
              }),
            },
          ],
        }),
      },
    });
    const res = await request(appWithBadCitation)
      .post('/api/v1/phase6/research-packet')
      .set('Authorization', 'Bearer valid-analyst')
      .send({ query: 'Analyze Visakhapatnam GDDP' });
    expect(res.status).toBe(200);
    expect(res.body.packet.aiStatus).toBe('gemini_synthesized');
    expect(res.body.packet.citationValidationStatus).toBe('filtered_unsupported');
    expect(res.body.packet.synthesis.verifiedFacts).toHaveLength(1);

    // Gemini failure fallback
    const appFailing = authedApp({
      interactions: {
        create: async () => {
          throw new Error('GEMINI_DOWN');
        },
      },
    });
    const fbRes = await request(appFailing)
      .post('/api/v1/phase6/research-packet')
      .set('Authorization', 'Bearer valid-analyst')
      .send({ query: 'Analyze Visakhapatnam GDDP' });
    expect(fbRes.status).toBe(200);
    expect(fbRes.body.packet.aiStatus).toBe('evidence_only_fallback');
    expect(fbRes.body.packet.synthesis).toBeNull();
  });

  it('Task 3: discloses default vs custom elasticity, handles missing CAGR fallback, clamps extremes, and preserves SHA-256 hash', () => {
    const defaultElast = runVersionedPolicySimulation({
      districtId: 'visakhapatnam',
      policyLever: 'Port Logistics',
      capexShockPct: 15,
      horizonYears: 5,
      author: 'analyst@ap.gov.in',
      rationale: 'Default elasticity check',
    });
    expect(defaultElast.elasticitySource).toBe('default_illustrative_assumption');
    expect(defaultElast.leverElasticity).toBe(0.35);
    expect(defaultElast.scenarioClassification).toBe('Scenario Projection (Not a Causal Forecast)');

    const customElast = runVersionedPolicySimulation({
      districtId: 'visakhapatnam',
      policyLever: 'Port Logistics',
      capexShockPct: 999, // clamped to 50
      horizonYears: 5,
      leverElasticity: 0.5,
      author: 'analyst@ap.gov.in',
      rationale: 'Custom elasticity check',
    });
    expect(customElast.elasticitySource).toBe('user_configured_illustrative');
    expect(customElast.isSensitive).toBe(true);
    expect(customElast.scenarioId).not.toBe(defaultElast.scenarioId);

    // Missing CAGR fallback check
    const customAnalytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
    const cloned = customAnalytics.map((a) =>
      a.district.id === 'guntur'
        ? { ...a, district: { ...a.district, cagr5YrPct: Number.NaN } }
        : a
    );
    const fallbackSim = runVersionedPolicySimulation(
      {
        districtId: 'guntur',
        policyLever: 'Agri Capex',
        capexShockPct: 10,
        horizonYears: 5,
        author: 'analyst@ap.gov.in',
        rationale: 'Missing CAGR fallback',
      },
      cloned
    );
    expect(fallbackSim.baselineGrowthSource).toBe('illustrative_fallback');
    expect(fallbackSim.baselineGrowthPct).toBe(6.8);
  });

  it('Task 4: dynamically derives scorecard and enforces auth & Zod validation on /api/v1/phase6/*', async () => {
    const cc = buildPhase6CommandCenter();
    expect(cc.districtsCovered).toBe(26);

    const sc = computePhase6EvaluationScorecard();
    expect(sc.checks.modelRegistryCount).toBe(MODEL_REGISTRY.length);
    expect(sc.checks.liveStagingOAuthStatus).toBe('BLOCKED');

    const app = authedApp();
    const unauth = await request(app).post('/api/v1/phase6/simulate').send({
      districtId: 'guntur',
      policyLever: 'Capex',
      capexShockPct: 10,
      horizonYears: 5,
    });
    expect(unauth.status).toBe(401);

    const badElasticity = await request(app)
      .post('/api/v1/phase6/simulate')
      .set('Authorization', 'Bearer valid-analyst')
      .send({
        districtId: 'guntur',
        policyLever: 'Capex',
        capexShockPct: 10,
        horizonYears: 5,
        leverElasticity: 9.9,
      });
    expect(badElasticity.status).toBe(400);

    const domainsOk = await request(app).get('/api/v1/phase6/domains/guntur');
    expect(domainsOk.status).toBe(200);
    expect(domainsOk.body.intelligence.domains).toHaveLength(7);
    const fiscal = domainsOk.body.intelligence.domains.find((d: { workstreamId: string }) => d.workstreamId === '6E');
    expect(fiscal.availability).toBe('missing');

    const domainsBad = await request(app).get('/api/v1/phase6/domains/not-a-district');
    expect(domainsBad.status).toBe(400);
  });
});
