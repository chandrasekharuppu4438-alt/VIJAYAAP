import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts.ts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics.ts';
import {
  buildStressTestCsv,
  runMacroShockStressTest,
  SHOCK_PRESETS,
} from '../src/utils/stressTestEngine.ts';
import { executeDeterministicAgentTool } from '../src/ai/agentTools.ts';
import { createApp } from '../server.ts';
import { AsyncJobManager } from '../src/jobs/jobManager.ts';

describe('Phase 9 Spatial Leontief-Contagion Macro-Shock Stress Engine & API', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('computes bounded direct + 2-hop spatial spillover losses across all 26 districts for every preset', () => {
    for (const preset of SHOCK_PRESETS) {
      const res = runMacroShockStressTest(analytics, { preset: preset.id });
      expect(res.districts).toHaveLength(26);
      expect(res.regionalSummary).toHaveLength(3);
      expect(res.totalGddpAtRiskCr).toBeGreaterThan(0);
      expect(res.totalSpilloverLossCr).toBeGreaterThan(0);
      expect(res.totalGddpAtRiskCr).toBeCloseTo(res.totalDirectLossCr + res.totalSpilloverLossCr, 0);
      expect(res.stateGddpLossPct).toBeGreaterThan(0);
      expect(res.stateGddpLossPct).toBeLessThan(40);
      expect(res.totalReliefPackageCr).toBeGreaterThan(0);
      expect(res.avgRecoveryMonths).toBeGreaterThanOrEqual(2);
    }
  });

  it('produces zero spillover when spatialContagionRho is 0 and strictly increases spillover with higher rho', () => {
    const noSpill = runMacroShockStressTest(analytics, {
      preset: 'bay_cyclone',
      spatialContagionRho: 0,
    });
    expect(noSpill.totalSpilloverLossCr).toBe(0);
    expect(noSpill.spilloverSharePct).toBe(0);

    const highSpill = runMacroShockStressTest(analytics, {
      preset: 'bay_cyclone',
      spatialContagionRho: 0.4,
    });
    expect(highSpill.totalSpilloverLossCr).toBeGreaterThan(0);
    expect(highSpill.totalGddpAtRiskCr).toBeGreaterThan(noSpill.totalGddpAtRiskCr);
  });

  it('reflects regional epicenter exposure and generates a 27-line formula-safe CSV export', () => {
    const drought = runMacroShockStressTest(analytics, { preset: 'rayalaseema_drought' });
    const rayalaseema = drought.regionalSummary.find((r) => r.region === 'Rayalaseema')!;
    const coastal = drought.regionalSummary.find((r) => r.region === 'Coastal Andhra')!;
    expect(rayalaseema.totalLossPct).toBeGreaterThan(coastal.totalLossPct);

    const csv = buildStressTestCsv(drought);
    expect(csv.trim().split('\n')).toHaveLength(27);
    expect(csv).toContain('SpatialSpillover_Cr');
  });

  it('serves validated POST /api/v1/stress-test and rejects out-of-range contagion parameters', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const okRes = await request(app).post('/api/v1/stress-test').send({
      preset: 'export_freight_shock',
      spatialContagionRho: 0.3,
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.stressTest.districts).toHaveLength(26);

    const badRho = await request(app).post('/api/v1/stress-test').send({
      preset: 'bay_cyclone',
      spatialContagionRho: 0.99,
    });
    expect(badRho.status).toBe(400);

    const badPreset = await request(app).post('/api/v1/stress-test').send({
      preset: 'alien_invasion',
    });
    expect(badPreset.status).toBe(400);
  });

  it('executes the 7th deterministic AI agent tool run_macro_stress_test cleanly', () => {
    const outcome = executeDeterministicAgentTool('run_macro_stress_test', {
      preset: 'bay_cyclone',
      spatialContagionRho: 0.3,
    });
    expect(outcome.name).toBe('run_macro_stress_test');
    expect(outcome.summary).toContain('bay_cyclone');
    expect(outcome.citations.length).toBeGreaterThan(0);
    const data = outcome.data as { top8ExposedDistricts: Array<{ districtName: string }> };
    expect(data.top8ExposedDistricts).toHaveLength(8);
  });
});
