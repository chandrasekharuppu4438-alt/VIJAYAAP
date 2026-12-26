import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts.ts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics.ts';
import {
  buildAllocationPlanCsv,
  computePopulationWeightedGini,
  optimizeStateCapitalAllocation,
} from '../src/utils/budgetOptimizer.ts';
import { executeDeterministicAgentTool } from '../src/ai/agentTools.ts';
import { createApp } from '../server.ts';
import { AsyncJobManager } from '../src/jobs/jobManager.ts';

describe('Phase 8 Statewide KKT Capital Allocation Optimizer, Pareto Frontier & API', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('computes exact population-weighted Gini bounds (0 for perfect equality, > 0 for AP baseline)', () => {
    const equalGini = computePopulationWeightedGini([
      { pciRs: 250000, populationLakhs: 20 },
      { pciRs: 250000, populationLakhs: 15 },
      { pciRs: 250000, populationLakhs: 30 },
    ]);
    expect(equalGini).toBe(0);

    const apGini = computePopulationWeightedGini(
      AP_DISTRICTS.map((d) => ({ pciRs: d.perCapitaIncomeRs, populationLakhs: d.populationLakhs }))
    );
    expect(apGini).toBeGreaterThan(0.05);
    expect(apGini).toBeLessThan(0.45);
  });

  it('conserves exact statewide budget across 26 districts and produces a monotonic equity-efficiency Pareto frontier', () => {
    const res = optimizeStateCapitalAllocation(analytics, {
      totalBudgetCr: 25000,
      strategy: 'balanced_pareto',
      equityWeight: 0.45,
      minDistrictSharePct: 1.5,
      maxDistrictSharePct: 12,
    });

    expect(res.allocations).toHaveLength(26);
    const totalAllocated = res.allocations.reduce((s, r) => s + r.allocatedCr, 0);
    expect(totalAllocated).toBeCloseTo(25000, 0);
    expect(res.portfolioBcr).toBeGreaterThan(1.0);
    expect(res.totalEstimatedJobs).toBeGreaterThan(100_000);

    expect(res.paretoFrontier).toHaveLength(21);
    const pureGrowth = res.paretoFrontier[0];
    const maxEquity = res.paretoFrontier[20];
    // Pure growth yields higher total 5-yr GDDP; max equity yields greater Gini reduction
    expect(pureGrowth.incrementalGddpCr).toBeGreaterThanOrEqual(maxEquity.incrementalGddpCr);
    expect(maxEquity.giniReductionBps).toBeGreaterThan(pureGrowth.giniReductionBps);

    // CSV formula-injection safe export has header + 26 rows
    const csv = buildAllocationPlanCsv(res);
    expect(csv.trim().split('\n')).toHaveLength(27);
    expect(csv).toContain('AllocatedBudget_Cr');
  });

  it('respects locked cabinet earmarks while re-optimizing remaining districts to budget conservation', () => {
    const res = optimizeStateCapitalAllocation(analytics, {
      totalBudgetCr: 30000,
      strategy: 'regional_convergence',
      equityWeight: 0.85,
      lockedAllocations: {
        visakhapatnam: 4000,
        srikakulam: 2500,
      },
    });

    const vsp = res.allocations.find((r) => r.districtId === 'visakhapatnam')!;
    const skl = res.allocations.find((r) => r.districtId === 'srikakulam')!;
    expect(vsp.locked).toBe(true);
    expect(vsp.allocatedCr).toBeCloseTo(4000, 1);
    expect(skl.locked).toBe(true);
    expect(skl.allocatedCr).toBeCloseTo(2500, 1);

    const sum = res.allocations.reduce((s, r) => s + r.allocatedCr, 0);
    expect(sum).toBeCloseTo(30000, 0);
  });

  it('serves validated POST /api/v1/optimize/budget and rejects invalid district locks or over-budget locks', async () => {
    const app = createApp({ jobManager: new AsyncJobManager() });

    const okRes = await request(app).post('/api/v1/optimize/budget').send({
      totalBudgetCr: 20000,
      strategy: 'corridor_catalyst',
      equityWeight: 0.3,
      lockedAllocations: { tirupati: 2000 },
    });
    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.optimization.allocations).toHaveLength(26);
    expect(okRes.body.optimization.paretoFrontier).toHaveLength(21);

    const badDistRes = await request(app).post('/api/v1/optimize/budget').send({
      totalBudgetCr: 20000,
      lockedAllocations: { fake_district_id: 1000 },
    });
    expect(badDistRes.status).toBe(400);

    const overBudgetRes = await request(app).post('/api/v1/optimize/budget').send({
      totalBudgetCr: 5000,
      lockedAllocations: { visakhapatnam: 4000, guntur: 2500 },
    });
    expect(overBudgetRes.status).toBe(400);
  });

  it('executes the 6th deterministic AI agent tool optimize_state_budget cleanly', () => {
    const outcome = executeDeterministicAgentTool('optimize_state_budget', {
      totalBudgetCr: 40000,
      strategy: 'regional_convergence',
      equityWeight: 0.8,
    });
    expect(outcome.name).toBe('optimize_state_budget');
    expect(outcome.summary).toContain('40,000');
    expect(outcome.citations.length).toBeGreaterThan(0);
    const data = outcome.data as {
      totalBudgetCr: number;
      top8DistrictAllocations: Array<{ districtName: string }>;
    };
    expect(data.totalBudgetCr).toBe(40000);
    expect(data.top8DistrictAllocations).toHaveLength(8);
  });
});
