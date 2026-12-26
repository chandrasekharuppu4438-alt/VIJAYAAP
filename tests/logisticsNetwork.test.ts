import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  logisticsNetworkToCsv,
  optimizeLogisticsNetwork,
} from '../src/utils/logisticsNetworkEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

describe('Phase 14 Multimodal Freight Gravity, Huff Catchment & Dijkstra Logistics Engine', () => {
  it('computes valid contiguous Dijkstra paths and exact 100% Huff port probabilities across all 26 districts', () => {
    const res = optimizeLogisticsNetwork(analytics, {
      originDistrictId: 'kurnool',
      mode: 'rail_intermodal',
      commodityProfile: 'auto_electronics',
      cargoTonnes: 1500,
      corridorScenario: 'baseline',
    });

    expect(res.districts).toHaveLength(26);
    expect(res.ports).toHaveLength(4);

    // Every district's Huff probabilities across the 4 gateway ports must sum to ~100%
    for (const d of res.districts) {
      const shareSum = Object.values(d.portSharesPct).reduce((s, v) => s + v, 0);
      expect(shareSum).toBeGreaterThanOrEqual(99.8);
      expect(shareSum).toBeLessThanOrEqual(100.2);
      expect(d.shortestPathKm).toBeGreaterThan(0);
      expect(d.routeDistrictIds[0]).toBe(d.districtId);
    }

    // Verify contiguity of every consecutive hop in the origin shortest path
    const byId = new Map(AP_DISTRICTS.map((d) => [d.id, d]));
    for (let i = 0; i < res.optimalRouteDistrictIds.length - 1; i++) {
      const curr = byId.get(res.optimalRouteDistrictIds[i]);
      const next = res.optimalRouteDistrictIds[i + 1];
      expect(curr?.neighbors).toContain(next);
    }

    // Statewide port hinterland shares must sum to ~100%
    const statePortShareSum = res.ports.reduce((s, p) => s + p.hinterlandSharePct, 0);
    expect(statePortShareSum).toBeGreaterThanOrEqual(99.5);
    expect(statePortShareSum).toBeLessThanOrEqual(100.5);
  });

  it('re-allocates port hinterland share on Machilipatnam expansion and Vizag congestion stress', () => {
    const base = optimizeLogisticsNetwork(analytics, {
      originDistrictId: 'guntur',
      corridorScenario: 'baseline',
    });
    const mptUp = optimizeLogisticsNetwork(analytics, {
      originDistrictId: 'guntur',
      corridorScenario: 'machilipatnam_upgrade',
    });
    const vspStress = optimizeLogisticsNetwork(analytics, {
      originDistrictId: 'visakhapatnam',
      corridorScenario: 'vizag_port_congestion',
    });

    const baseMpt = base.ports.find((p) => p.portId === 'port-mpt')!;
    const upMpt = mptUp.ports.find((p) => p.portId === 'port-mpt')!;
    expect(upMpt.hinterlandSharePct).toBeGreaterThan(baseMpt.hinterlandSharePct);
    expect(upMpt.shareShiftBps).toBeGreaterThan(0);

    const baseVsp = base.ports.find((p) => p.portId === 'port-vsp')!;
    const stressVsp = vspStress.ports.find((p) => p.portId === 'port-vsp')!;
    expect(stressVsp.hinterlandSharePct).toBeLessThan(baseVsp.hinterlandSharePct);
    expect(stressVsp.isDisrupted).toBe(true);
  });

  it('shows authentic intermodal rail cost & Scope-3 CO2 savings over long inland hauls and exports safe CSV', () => {
    const res = optimizeLogisticsNetwork(analytics, {
      originDistrictId: 'ananthapuramu',
      mode: 'rail_intermodal',
      commodityProfile: 'minerals_steel',
      corridorScenario: 'dfc_rail_electrification',
    });

    const truck = res.modeComparisons.find((m) => m.mode === 'highway_truck')!;
    const rail = res.modeComparisons.find((m) => m.mode === 'rail_intermodal')!;
    expect(rail.costPerTonneRs).toBeLessThan(truck.costPerTonneRs);
    expect(rail.co2KgPerTonne).toBeLessThan(truck.co2KgPerTonne);
    expect(res.railShiftAnnualSavingsCr).toBeGreaterThan(0);
    expect(res.railShiftAnnualCo2SavedKt).toBeGreaterThan(0);

    const csv = logisticsNetworkToCsv(res);
    const lines = csv.trim().split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('Primary Gateway Port');
    expect(lines[0]).toContain('Shortest Corridor Route');
  });

  it('executes the 11th deterministic AI agent tool (optimize_freight_logistics)', () => {
    const outcome = executeDeterministicAgentTool('optimize_freight_logistics', {
      originDistrictId: 'Tirupati',
      mode: 'rail_intermodal',
      commodityProfile: 'auto_electronics',
      cargoTonnes: 1800,
      corridorScenario: 'rayalaseema_expressway',
    });

    expect(outcome.name).toBe('optimize_freight_logistics');
    expect(outcome.citations.some((c) => c.startsWith('POL-MAR-2024'))).toBe(true);
    const data = outcome.data as {
      originDistrictName: string;
      optimalPortName: string;
      optimalRouteDistanceKm: number;
      ports: unknown[];
    };
    expect(data.originDistrictName).toBe('Tirupati');
    expect(data.optimalRouteDistanceKm).toBeGreaterThan(0);
    expect(data.ports).toHaveLength(4);
  });

  it('serves validated POST /api/v1/logistics/optimize and rejects invalid inputs with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app)
      .post('/api/v1/logistics/optimize')
      .send({
        originDistrictId: 'kurnool',
        mode: 'rail_intermodal',
        commodityProfile: 'agri_aqua',
        cargoTonnes: 2000,
        distanceFrictionBeta: 1.9,
        corridorScenario: 'dfc_rail_electrification',
      });
    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.logistics.districts).toHaveLength(26);
    expect(ok.body.logistics.ports).toHaveLength(4);

    const badDistrict = await request(app)
      .post('/api/v1/logistics/optimize')
      .send({ originDistrictId: 'nonexistent-district' });
    expect(badDistrict.status).toBe(400);

    const badPort = await request(app)
      .post('/api/v1/logistics/optimize')
      .send({ disruptedPortIds: ['port-fake-99'] });
    expect(badPort.status).toBe(400);
  });
});
