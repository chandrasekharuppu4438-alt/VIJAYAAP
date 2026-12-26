import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { HISTORICAL_LIVESTOCK_13 } from '../src/data/apSupplemental';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  dairyValueChainToCsv,
  simulateDairyValueChain,
} from '../src/utils/dairyValueChainEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

describe('Phase 15 Dairy Value-Chain, Cold-Chain & 13-to-26 Crosswalk Engine', () => {
  it('conserves 100.00% of 2019 cattle & buffalo headcount from 13 original districts to 26 successor districts under both weighting methods', () => {
    const exact13Cattle = HISTORICAL_LIVESTOCK_13.reduce((s, r) => s + r.cattle2019, 0);
    const exact13Buffalo = HISTORICAL_LIVESTOCK_13.reduce((s, r) => s + r.buffalo2019, 0);
    const exact13Total = exact13Cattle + exact13Buffalo;

    for (const method of ['mandal_weighted', 'agri_area_weighted'] as const) {
      const sim = simulateDairyValueChain(analytics, {
        preset: 'white_revolution_2',
        allocationMethod: method,
      });

      expect(sim.districts).toHaveLength(26);
      expect(sim.historical13TotalHead2019).toBe(exact13Total);
      expect(sim.allocated26TotalHead2019).toBe(exact13Total);
      expect(sim.conservationDeltaHead).toBe(0);

      const sumCattle = sim.districts.reduce((s, d) => s + d.allocatedCattle2019, 0);
      const sumBuffalo = sim.districts.reduce((s, d) => s + d.allocatedBuffalo2019, 0);
      expect(sumCattle).toBe(exact13Cattle);
      expect(sumBuffalo).toBe(exact13Buffalo);
      expect(sim.districts.every((d) => d.allocatedTotalHead2019 > 0)).toBe(true);
    }
  });

  it('produces monotonic gains across genetics, cold-chain, value-add, and biogas levers', () => {
    const base = simulateDairyValueChain(analytics, { preset: 'baseline' });
    const whiteRev = simulateDairyValueChain(analytics, { preset: 'white_revolution_2' });
    const coldVa = simulateDairyValueChain(analytics, { preset: 'cold_chain_value_add' });
    const biogas = simulateDairyValueChain(analytics, { preset: 'climate_smart_biogas' });

    expect(whiteRev.projected2035MilkMmt).toBeGreaterThan(base.projected2035MilkMmt);
    expect(coldVa.annualSpoilageAvoidedMillionLitres).toBeGreaterThan(
      base.annualSpoilageAvoidedMillionLitres
    );
    expect(coldVa.totalPolicyFpSubsidyCr).toBeGreaterThan(base.totalPolicyFpSubsidyCr);
    expect(biogas.annualCo2eAbatedKt).toBeGreaterThan(base.annualCo2eAbatedKt);
    expect(biogas.annualBiogasRevenueCr).toBeGreaterThan(base.annualBiogasRevenueCr);

    // 11 yearly trajectory points (2025..2035)
    expect(whiteRev.yearlyTrajectory).toHaveLength(11);
    expect(whiteRev.yearlyTrajectory[0].year).toBe(2025);
    expect(whiteRev.yearlyTrajectory[10].year).toBe(2035);
    expect(whiteRev.yearlyTrajectory[10].totalDairyGvaCr).toBeGreaterThan(
      whiteRev.yearlyTrajectory[0].totalDairyGvaCr
    );
  });

  it('exports a formula-safe 26-district CSV matrix', () => {
    const sim = simulateDairyValueChain(analytics, { preset: 'cold_chain_value_add' });
    const csv = dairyValueChainToCsv(sim);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('District (26-District Structure)');
    expect(lines[0]).toContain('POL-FP-2024 Subsidy (INR Cr)');
  });

  it('executes the 12th deterministic AI agent tool (simulate_dairy_value_chain)', () => {
    const outcome = executeDeterministicAgentTool('simulate_dairy_value_chain', {
      preset: 'cold_chain_value_add',
      allocationMethod: 'mandal_weighted',
      focusDistrictId: 'Chittoor',
    });

    expect(outcome.name).toBe('simulate_dairy_value_chain');
    expect(outcome.citations.some((c) => c.startsWith('POL-FP-2024'))).toBe(true);
    const data = outcome.data as {
      conservationDeltaHead: number;
      projected2035MilkMmt: number;
      focusDistrict: { districtName: string; recommendedBmcUnits: number };
      top6MilkDistricts2035: unknown[];
    };
    expect(data.conservationDeltaHead).toBe(0);
    expect(data.projected2035MilkMmt).toBeGreaterThan(0);
    expect(data.focusDistrict.districtName).toBe('Chittoor');
    expect(data.top6MilkDistricts2035).toHaveLength(6);
  });

  it('serves validated POST /api/v1/dairy/simulate and rejects invalid parameters with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app)
      .post('/api/v1/dairy/simulate')
      .send({
        preset: 'climate_smart_biogas',
        allocationMethod: 'agri_area_weighted',
        coldChainTargetPct: 72,
        focusDistrictId: 'guntur',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.dairy.conservationDeltaHead).toBe(0);
    expect(ok.body.dairy.districts).toHaveLength(26);
    expect(ok.body.dairy.focusDistrict.districtId).toBe('guntur');

    const badCold = await request(app)
      .post('/api/v1/dairy/simulate')
      .send({ coldChainTargetPct: 120 });
    expect(badCold.status).toBe(400);

    const badDist = await request(app)
      .post('/api/v1/dairy/simulate')
      .send({ focusDistrictId: 'invalid-place' });
    expect(badDist.status).toBe(400);
  });
});
