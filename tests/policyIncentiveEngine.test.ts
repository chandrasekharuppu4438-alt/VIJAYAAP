import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  classifyIndustrialCorridor,
  evaluatePolicyIncentiveRoi,
  policySiteSelectionToCsv,
} from '../src/utils/policyIncentiveEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 11 AP Policy Incentive ROI & Industrial Corridor Suite', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('classifies all 26 Andhra Pradesh districts into 5 strategic industrial corridors', () => {
    const corridors = new Set(AP_DISTRICTS.map((d) => classifyIndustrialCorridor(d)));
    expect(corridors.size).toBe(5);
    expect(classifyIndustrialCorridor(AP_DISTRICTS.find((d) => d.id === 'visakhapatnam')!)).toBe('vcic');
    expect(classifyIndustrialCorridor(AP_DISTRICTS.find((d) => d.id === 'tirupati')!)).toBe('cbic');
    expect(classifyIndustrialCorridor(AP_DISTRICTS.find((d) => d.id === 'kurnool')!)).toBe('hbic_re');
    expect(classifyIndustrialCorridor(AP_DISTRICTS.find((d) => d.id === 'alluri-sitharama-raju')!)).toBe('tribal_agro');
  });

  it('computes positive NPV/IRR uplift, enforces cumulative policy stacking caps, and calculates Treasury Fiscal BCR', () => {
    const res = evaluatePolicyIncentiveRoi(analytics, {
      districtId: 'tirupati',
      sectorId: 'manufacturing',
      capexCr: 280,
      enterpriseTier: 'large',
      socialPriority: 'general',
    });

    expect(res.districtId).toBe('tirupati');
    expect(res.policyItems.length).toBeGreaterThanOrEqual(2);
    expect(res.policyItems.some((p) => p.policyId === 'POL-IND-2024')).toBe(true);
    expect(res.subsidyShareOfCapexPct).toBeLessThanOrEqual(res.stackingCapPct + 0.1);
    expect(res.postIncentive.npvCr).toBeGreaterThan(res.preIncentive.npvCr);
    expect(res.irrUpliftBps).toBeGreaterThan(0);
    expect(res.fiscalBcr).toBeGreaterThan(0);
    expect(res.districtRankings).toHaveLength(26);
    expect(res.corridorBenchmarks).toHaveLength(5);

    // Verify monotonic descending site-selection ranking
    for (let i = 1; i < res.districtRankings.length; i++) {
      expect(res.districtRankings[i - 1].compositeSiteScore).toBeGreaterThanOrEqual(
        res.districtRankings[i].compositeSiteScore
      );
      expect(res.districtRankings[i].rank).toBe(i + 1);
    }
  });

  it('applies higher stacking ceiling for priority MSME food-processing units and exports safe CSV', () => {
    const msmeRes = evaluatePolicyIncentiveRoi(analytics, {
      districtId: 'alluri-sitharama-raju',
      sectorId: 'food-processing',
      capexCr: 60,
      enterpriseTier: 'msme',
      socialPriority: 'women_sc_st',
    });

    expect(msmeRes.stackingCapPct).toBe(48);
    expect(msmeRes.policyItems.some((p) => p.policyId === 'POL-MSME-2024')).toBe(true);
    expect(msmeRes.policyItems.some((p) => p.policyId === 'POL-FP-2024')).toBe(true);

    const csv = policySiteSelectionToCsv(msmeRes);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('Composite_Site_Score');
    expect(csv).toContain('POL-FP-2024');
  });

  it('executes the 8th deterministic AI agent tool evaluate_policy_incentives with policy citations', () => {
    const outcome = executeDeterministicAgentTool('evaluate_policy_incentives', {
      districtId: 'kurnool',
      sectorId: 'renewable-energy',
      capexCr: 450,
      enterpriseTier: 'large',
    });

    expect(outcome.name).toBe('evaluate_policy_incentives');
    expect(outcome.summary).toContain('Kurnool');
    expect(outcome.citations.some((c) => c.startsWith('POL-CE-2024'))).toBe(true);
    const data = outcome.data as { irrUpliftBps: number; fiscalBcr: number; top5CorridorDistricts: unknown[] };
    expect(data.irrUpliftBps).toBeGreaterThan(0);
    expect(data.fiscalBcr).toBeGreaterThan(0);
    expect(data.top5CorridorDistricts).toHaveLength(5);
  });

  it('serves validated POST /api/v1/policy/incentive-roi and rejects invalid inputs with HTTP 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const okResp = await request(app)
      .post('/api/v1/policy/incentive-roi')
      .send({
        districtId: 'visakhapatnam',
        sectorId: 'it-services',
        capexCr: 200,
        enterpriseTier: 'large',
      });

    expect(okResp.status).toBe(200);
    expect(okResp.body.success).toBe(true);
    expect(okResp.body.evaluation.districtId).toBe('visakhapatnam');
    expect(okResp.body.evaluation.policyItems.some((p: { policyId: string }) => p.policyId === 'POL-IT-2024')).toBe(true);

    const badDistrict = await request(app)
      .post('/api/v1/policy/incentive-roi')
      .send({ districtId: 'nonexistent-district', sectorId: 'manufacturing' });
    expect(badDistrict.status).toBe(400);

    const badSector = await request(app)
      .post('/api/v1/policy/incentive-roi')
      .send({ districtId: 'tirupati', sectorId: 'crypto-mining' });
    expect(badSector.status).toBe(400);

    const badCapex = await request(app)
      .post('/api/v1/policy/incentive-roi')
      .send({ districtId: 'tirupati', sectorId: 'manufacturing', capexCr: 99999 });
    expect(badCapex.status).toBe(400);
  });
});
