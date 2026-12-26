import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics } from '../src/utils/analytics';
import {
  cleanEnergyGridToCsv,
  simulateCleanEnergyGrid,
} from '../src/utils/cleanEnergyGridEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 17 Clean Energy Grid, Pumped-Hydro Storage & Green Hydrogen Engine', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS);

  it('conserves statewide Solar/Wind, Pumped-Hydro & Electrolyzer capacity across 26 districts and models 2025-2035 trajectory', () => {
    const res = simulateCleanEnergyGrid(analytics, {
      preset: 'kakinada_vizag_green_h2',
      focusDistrictId: 'kakinada',
    });

    expect(res.districts).toHaveLength(26);
    expect(res.yearlyTrajectory).toHaveLength(11);
    expect(res.yearlyTrajectory[0].year).toBe(2025);
    expect(res.yearlyTrajectory[10].year).toBe(2035);

    const sumSw = res.districts.reduce((s, d) => s + d.solarWindGw, 0);
    const sumPsp = res.districts.reduce((s, d) => s + d.pumpedHydroGw, 0);
    const sumElecGw = res.districts.reduce((s, d) => s + d.electrolyzerMw, 0) / 1000;

    expect(Math.abs(sumSw - res.solarWindTargetGw)).toBeLessThan(0.25);
    expect(Math.abs(sumPsp - res.pumpedHydroGw)).toBeLessThan(0.25);
    expect(Math.abs(sumElecGw - res.electrolyzerGw)).toBeLessThan(0.05);

    expect(res.focusDistrict.districtId).toBe('kakinada');
    expect(res.focusDistrict.archetype).toBe('Green H2 Port Hub');
    expect(res.greenAmmoniaMmtpa).toBeGreaterThan(2.5);
    expect(res.totalPolCeWaiverCr).toBeGreaterThan(20_000);
  });

  it('shows Clean Energy 4.0 lowers industrial tariff, curtailment & LCOH while raising RE share and shock shield vs baseline', () => {
    const base = simulateCleanEnergyGrid(analytics, { preset: 'baseline_grid' });
    const accelerated = simulateCleanEnergyGrid(analytics, { preset: 'net_zero_industrial_2035' });

    expect(accelerated.reShare2035Pct).toBeGreaterThan(base.reShare2035Pct + 25);
    expect(accelerated.curtailment2035Pct).toBeLessThan(base.curtailment2035Pct);
    expect(accelerated.industrialTariff2035RsKwh).toBeLessThan(base.industrialTariff2035RsKwh);
    expect(accelerated.lcohUsdPerKg).toBeLessThan(base.lcohUsdPerKg);
    expect(accelerated.lcohUsdPerKg).toBeLessThan(2.2);
    expect(accelerated.annualCo2eAbated2035Mt).toBeGreaterThan(base.annualCo2eAbated2035Mt * 2);
    expect(accelerated.energyShockShieldPct).toBeGreaterThan(base.energyShockShieldPct + 20);
    expect(accelerated.gridReadinessStatus).toBe('Dispatchable Export Leader');
  });

  it('exports formula-injection-safe CSV for all 26 districts', () => {
    const res = simulateCleanEnergyGrid(analytics, { preset: 'rayalaseema_psp_hub' });
    const mutated = {
      ...res,
      districts: res.districts.map((d, idx) => (idx === 0 ? { ...d, districtName: '=SUM(1+1)' } : d)),
    };
    const csv = cleanEnergyGridToCsv(mutated);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('Pumped-Hydro Storage (GW)');
    expect(lines[1].startsWith("'=SUM(1+1),")).toBe(true);
  });

  it('executes the 14th deterministic AI agent tool simulate_clean_energy_grid', () => {
    const out = executeDeterministicAgentTool('simulate_clean_energy_grid', {
      preset: 'rayalaseema_psp_hub',
      solarWindTargetGw: 55,
      pumpedHydroGw: 16,
      focusDistrictId: 'kurnool',
    });

    expect(out.name).toBe('simulate_clean_energy_grid');
    const data = out.data as {
      preset: string;
      reShare2035Pct: number;
      lcohUsdPerKg: number;
      energyShockShieldPct: number;
      focusDistrict: { districtId: string };
      top6CleanEnergyDistricts: unknown[];
    };
    expect(data.preset).toBe('rayalaseema_psp_hub');
    expect(data.reShare2035Pct).toBeGreaterThan(55);
    expect(data.lcohUsdPerKg).toBeGreaterThan(1.5);
    expect(data.energyShockShieldPct).toBeGreaterThan(25);
    expect(data.focusDistrict.districtId).toBe('kurnool');
    expect(data.top6CleanEnergyDistricts).toHaveLength(6);

    const bad = executeDeterministicAgentTool('simulate_clean_energy_grid', {
      solarWindTargetGw: 500,
    });
    expect((bad.data as { error?: string }).error).toBeTruthy();
  });

  it('serves validated POST /api/v1/energy/grid-transition and rejects invalid payloads with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app).post('/api/v1/energy/grid-transition').send({
      preset: 'net_zero_industrial_2035',
      solarWindTargetGw: 76,
      pumpedHydroGw: 19,
      electrolyzerGw: 10,
      transmissionCapexKCr: 40,
      carbonPriceUsdPerTonne: 80,
      focusDistrictId: 'visakhapatnam',
    });

    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.energy.districts).toHaveLength(26);
    expect(ok.body.energy.yearlyTrajectory).toHaveLength(11);
    expect(ok.body.energy.focusDistrict.districtId).toBe('visakhapatnam');
    expect(ok.body.energy.gridReadinessStatus).toBe('Dispatchable Export Leader');

    const badDistrict = await request(app).post('/api/v1/energy/grid-transition').send({
      focusDistrictId: 'unknown-zone',
    });
    expect(badDistrict.status).toBe(400);

    const badGw = await request(app).post('/api/v1/energy/grid-transition').send({
      pumpedHydroGw: 99,
    });
    expect(badGw.status).toBe(400);
  });
});
