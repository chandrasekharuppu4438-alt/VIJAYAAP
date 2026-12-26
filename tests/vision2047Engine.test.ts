import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  simulateSwarnaAndhra2047,
  vision2047ToCsv,
} from '../src/utils/vision2047Engine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 12 Swarna Andhra @ 2047 Statewide Convergence Suite', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('aggregates all 26 AP districts across 2025–2047 with monotonic GSDP expansion and regional share consistency', () => {
    const sim = simulateSwarnaAndhra2047(analytics, {
      pathway: 'swarna_andhra_2047',
      targetGsdp2047LakhCr: 195,
    });

    expect(sim.annualTrajectory).toHaveLength(23); // 2025..2047 inclusive
    expect(sim.districts).toHaveLength(26);
    expect(sim.regionalSummary).toHaveLength(3);
    expect(sim.gsdp2047LakhCr).toBeGreaterThan(sim.gsdp2034LakhCr);
    expect(sim.gsdp2034LakhCr).toBeGreaterThan(sim.gsdp2025LakhCr);
    expect(sim.pci2047Rs).toBeGreaterThan(sim.pci2025Rs * 4);
    expect(sim.yearCrosses1TrillionUsd).not.toBeNull();

    // Regional shares sum to ~100%
    const shareSum = sim.regionalSummary.reduce((s, r) => s + r.share2047Pct, 0);
    expect(shareSum).toBeGreaterThan(99.5);
    expect(shareSum).toBeLessThan(100.5);

    // Structural shift away from primary agriculture toward industry + services
    expect(sim.structuralShift2025To2047.agriEndPct).toBeLessThan(
      sim.structuralShift2025To2047.agriStartPct
    );
  });

  it('compresses inter-district PCI Gini inequality with negative β-convergence under convergence_first pathway', () => {
    const baseline = simulateSwarnaAndhra2047(analytics, {
      pathway: 'baseline_trend',
      convergenceTransferIntensity: 0.05,
    });
    const conv = simulateSwarnaAndhra2047(analytics, {
      pathway: 'convergence_first',
      convergenceTransferIntensity: 0.95,
    });

    expect(conv.gini2047).toBeLessThan(conv.gini2025);
    expect(conv.gini2047).toBeLessThan(baseline.gini2047);
    expect(conv.giniChangeBps).toBeLessThan(0);
    expect(conv.betaConvergenceSlope).toBeLessThan(0);
  });

  it('exports formula-safe 26-district CSV trajectory with complete columns', () => {
    const sim = simulateSwarnaAndhra2047(analytics, { pathway: 'swarna_andhra_2047' });
    const csv = vision2047ToCsv(sim);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('GDDP_2047_USD_Bn');
    expect(csv).toContain('Visakhapatnam');
  });

  it('executes the 9th deterministic AI agent tool simulate_swarna_andhra_2047', () => {
    const outcome = executeDeterministicAgentTool('simulate_swarna_andhra_2047', {
      pathway: 'swarna_andhra_2047',
      targetGsdp2047LakhCr: 200,
    });

    expect(outcome.name).toBe('simulate_swarna_andhra_2047');
    expect(outcome.summary).toContain('Swarna Andhra @ 2047');
    expect(outcome.citations[0]).toContain('DS-001');
    const data = outcome.data as { gsdp2047LakhCr: number; top6Districts2047: unknown[] };
    expect(data.gsdp2047LakhCr).toBeGreaterThan(100);
    expect(data.top6Districts2047).toHaveLength(6);
  });

  it('serves validated POST /api/v1/vision2047/statewide and rejects out-of-range payloads with HTTP 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const okResp = await request(app)
      .post('/api/v1/vision2047/statewide')
      .send({
        pathway: 'convergence_first',
        targetGsdp2047LakhCr: 185,
        usdInrRate: 85,
      });

    expect(okResp.status).toBe(200);
    expect(okResp.body.success).toBe(true);
    expect(okResp.body.simulation.pathway).toBe('convergence_first');
    expect(okResp.body.simulation.districts).toHaveLength(26);

    const badPathway = await request(app)
      .post('/api/v1/vision2047/statewide')
      .send({ pathway: 'hyper_warp' });
    expect(badPathway.status).toBe(400);

    const badTarget = await request(app)
      .post('/api/v1/vision2047/statewide')
      .send({ targetGsdp2047LakhCr: 9999 });
    expect(badTarget.status).toBe(400);
  });
});
