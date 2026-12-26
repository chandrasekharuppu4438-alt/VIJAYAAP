import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics } from '../src/utils/analytics';
import {
  simulateWorkforceDividend,
  workforceDividendToCsv,
} from '../src/utils/workforceDividendEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 18 Human Capital, Skill-Demand Matching & Workforce Dividend Engine', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS);

  it('models all 26 AP districts and 11-year (2025-2035) workforce trajectory with GCC & corridor archetypes', () => {
    const res = simulateWorkforceDividend(analytics, {
      preset: 'vizag_amaravati_gcc',
      focusDistrictId: 'visakhapatnam',
    });

    expect(res.districts).toHaveLength(26);
    expect(res.yearlyTrajectory).toHaveLength(11);
    expect(res.yearlyTrajectory[0].year).toBe(2025);
    expect(res.yearlyTrajectory[10].year).toBe(2035);

    expect(res.focusDistrict.districtId).toBe('visakhapatnam');
    expect(res.focusDistrict.talentArchetype).toBe('Tier-2 IT & GCC Magnet');
    expect(res.focusDistrict.bestMatchedSectorId).toBe('it-services');
    expect(res.totalFormalJobs10YrLakh).toBeGreaterThan(20);
    expect(res.skillingFiscalRoiMultiple).toBeGreaterThan(1.5);
  });

  it('contrasts Demographic Dividend Mission against Status Quo Out-Migration across LFPR, STEM retention & GSDP dividend', () => {
    const statusQuo = simulateWorkforceDividend(analytics, { preset: 'status_quo_migration' });
    const dividend = simulateWorkforceDividend(analytics, {
      preset: 'women_lfpr_demographic_dividend',
    });

    expect(dividend.femaleLfpr2035Pct).toBeGreaterThan(statusQuo.femaleLfpr2035Pct + 12);
    expect(dividend.stemRetention2035Pct).toBeGreaterThan(statusQuo.stemRetention2035Pct + 25);
    expect(dividend.totalFormalJobs10YrLakh).toBeGreaterThan(statusQuo.totalFormalJobs10YrLakh * 2);
    expect(dividend.annualGsdpDividend2035Cr).toBeGreaterThan(statusQuo.annualGsdpDividend2035Cr * 2);
    expect(dividend.dividendStatus).toBe('High Demographic Dividend');
    expect(statusQuo.dividendStatus).toBe('Out-Migration Drag');
  });

  it('exports formula-injection-safe CSV for all 26 districts', () => {
    const res = simulateWorkforceDividend(analytics, { preset: 'corridor_iti_apprenticeship' });
    const mutated = {
      ...res,
      districts: res.districts.map((d, i) => (i === 0 ? { ...d, districtName: '@HYPERLINK("x")' } : d)),
    };
    const csv = workforceDividendToCsv(mutated);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('Talent Readiness Score');
    expect(lines[1].startsWith('"\'@HYPERLINK(""x"")",')).toBe(true);
  });

  it('executes the 15th deterministic AI agent tool simulate_workforce_skill_dividend', () => {
    const out = executeDeterministicAgentTool('simulate_workforce_skill_dividend', {
      preset: 'corridor_iti_apprenticeship',
      targetFemaleLfprPct: 48,
      annualUpskillingLakh: 11,
      focusDistrictId: 'tirupati',
    });

    expect(out.name).toBe('simulate_workforce_skill_dividend');
    const data = out.data as {
      preset: string;
      totalFormalJobs10YrLakh: number;
      femaleLfpr2035Pct: number;
      focusDistrict: { districtId: string };
      top6TalentDistricts: unknown[];
    };
    expect(data.preset).toBe('corridor_iti_apprenticeship');
    expect(data.totalFormalJobs10YrLakh).toBeGreaterThan(30);
    expect(data.femaleLfpr2035Pct).toBeCloseTo(48, 0);
    expect(data.focusDistrict.districtId).toBe('tirupati');
    expect(data.top6TalentDistricts).toHaveLength(6);

    const bad = executeDeterministicAgentTool('simulate_workforce_skill_dividend', {
      targetFemaleLfprPct: 95,
    });
    expect((bad.data as { error?: string }).error).toBeTruthy();
  });

  it('serves validated POST /api/v1/workforce/dividend and rejects invalid payloads with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app).post('/api/v1/workforce/dividend').send({
      preset: 'women_lfpr_demographic_dividend',
      targetFemaleLfprPct: 52,
      annualUpskillingLakh: 12,
      stemRetentionBoostPct: 55,
      itGccWageArbitragePct: 35,
      skillingBudgetCrYr: 4200,
      focusDistrictId: 'ntr',
    });

    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.workforce.districts).toHaveLength(26);
    expect(ok.body.workforce.yearlyTrajectory).toHaveLength(11);
    expect(ok.body.workforce.focusDistrict.districtId).toBe('ntr');
    expect(ok.body.workforce.dividendStatus).toBe('High Demographic Dividend');

    const badDistrict = await request(app).post('/api/v1/workforce/dividend').send({
      focusDistrictId: 'non-existent-district',
    });
    expect(badDistrict.status).toBe(400);

    const badLfpr = await request(app).post('/api/v1/workforce/dividend').send({
      targetFemaleLfprPct: 120,
    });
    expect(badLfpr.status).toBe(400);
  });
});
