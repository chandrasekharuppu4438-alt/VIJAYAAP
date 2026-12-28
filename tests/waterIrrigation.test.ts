import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics } from '../src/utils/analytics';
import {
  simulateWaterIrrigationBasin,
  waterIrrigationToCsv,
} from '../src/utils/waterIrrigationEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 19 River-Basin Water, Polavaram Interlinking & Crop Diversification Engine', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS);

  it('models all 26 AP districts across 4 river basins and 11-year (2025-2035) water & crop trajectory', () => {
    const res = simulateWaterIrrigationBasin(analytics, {
      preset: 'polavaram_interlinking',
      focusDistrictId: 'ananthapuramu',
    });

    expect(res.districts).toHaveLength(26);
    expect(res.basinSummary).toHaveLength(4);
    expect(res.yearlyTrajectory).toHaveLength(11);
    expect(res.yearlyTrajectory[0].year).toBe(2025);
    expect(res.yearlyTrajectory[10].year).toBe(2035);

    const totalBasinDistricts = res.basinSummary.reduce((s, b) => s + b.districtCount, 0);
    expect(totalBasinDistricts).toBe(26);

    const sumTmc = res.districts.reduce((s, d) => s + d.waterSecuredTmc, 0);
    expect(Math.abs(sumTmc - res.totalWaterSecuredTmc)).toBeLessThan(1.5);

    expect(res.focusDistrict.districtId).toBe('ananthapuramu');
    expect(res.focusDistrict.basin).toBe('Penna & Rayalaseema Lift');
    expect(res.agriGvaUplift2035Cr).toBeGreaterThan(25_000);
  });

  it('contrasts Climate-Resilient Interlinking + Drip against Baseline Canal across groundwater, drought safety & farm income', () => {
    const baseline = simulateWaterIrrigationBasin(analytics, {
      preset: 'baseline_canal',
      monsoonAnomalyPct: -15,
    });
    const resilient = simulateWaterIrrigationBasin(analytics, {
      preset: 'climate_resilient_basin_2035',
    });

    expect(resilient.totalWaterSecuredTmc).toBeGreaterThan(baseline.totalWaterSecuredTmc + 120);
    expect(resilient.groundwaterStage2035Pct).toBeLessThan(baseline.groundwaterStage2035Pct - 10);
    expect(resilient.droughtSafeCroppedAreaPct).toBeGreaterThan(baseline.droughtSafeCroppedAreaPct + 20);
    expect(resilient.avgFarmIncome2035LakhHa).toBeGreaterThan(baseline.avgFarmIncome2035LakhHa);
    expect(resilient.basinSecurityStatus).toBe('Water-Secure & Drought-Proof');
  });

  it('exports formula-injection-safe CSV for all 26 districts', () => {
    const res = simulateWaterIrrigationBasin(analytics, { preset: 'rayalaseema_micro_horticulture' });
    const mutated = {
      ...res,
      districts: res.districts.map((d, i) => (i === 0 ? { ...d, districtName: '+2+3*cmd' } : d)),
    };
    const csv = waterIrrigationToCsv(mutated);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('Water Secured (TMCft)');
    expect(lines[1].startsWith("'+2+3*cmd,")).toBe(true);
  });

  it('executes the 16th deterministic AI agent tool simulate_water_irrigation_basin', () => {
    const out = executeDeterministicAgentTool('simulate_water_irrigation_basin', {
      preset: 'rayalaseema_micro_horticulture',
      polavaramCompletionPct: 96,
      microIrrigationCoveragePct: 75,
      focusDistrictId: 'ysr-kadapa',
    });

    expect(out.name).toBe('simulate_water_irrigation_basin');
    const data = out.data as {
      preset: string;
      totalWaterSecuredTmc: number;
      droughtSafeCroppedAreaPct: number;
      focusDistrict: { districtId: string };
      top6BasinDistricts: unknown[];
    };
    expect(data.preset).toBe('rayalaseema_micro_horticulture');
    expect(data.totalWaterSecuredTmc).toBeGreaterThan(250);
    expect(data.droughtSafeCroppedAreaPct).toBeGreaterThan(70);
    expect(data.focusDistrict.districtId).toBe('ysr-kadapa');
    expect(data.top6BasinDistricts).toHaveLength(6);

    const bad = executeDeterministicAgentTool('simulate_water_irrigation_basin', {
      polavaramCompletionPct: 200,
    });
    expect((bad.data as { error?: string }).error).toBeTruthy();
  });

  it('serves validated POST /api/v1/water/irrigation and rejects invalid payloads with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app).post('/api/v1/water/irrigation').send({
      preset: 'climate_resilient_basin_2035',
      polavaramCompletionPct: 100,
      godavariPennaDiversionTmc: 195,
      microIrrigationCoveragePct: 78,
      horticultureShiftPct: 38,
      monsoonAnomalyPct: -10,
      focusDistrictId: 'west-godavari',
    });

    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.water.districts).toHaveLength(26);
    expect(ok.body.water.basinSummary).toHaveLength(4);
    expect(ok.body.water.yearlyTrajectory).toHaveLength(11);
    expect(ok.body.water.focusDistrict.districtId).toBe('west-godavari');
    expect(ok.body.water.basinSecurityStatus).toBe('Water-Secure & Drought-Proof');

    const badDistrict = await request(app).post('/api/v1/water/irrigation').send({
      focusDistrictId: 'unknown-basin-district',
    });
    expect(badDistrict.status).toBe(400);

    const badAnomaly = await request(app).post('/api/v1/water/irrigation').send({
      monsoonAnomalyPct: -85,
    });
    expect(badAnomaly.status).toBe(400);
  });
});
