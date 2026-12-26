import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../src/utils/analytics';
import {
  optimizeApInvestmentPortfolio,
  portfolioTearSheetToCsv,
} from '../src/utils/portfolioOptimizer';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 13 Multi-District Markowitz & Cholesky CVaR Portfolio Suite', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  it('solves bounded-simplex weights summing to 100%, enforces single-deal cap, and proves spatial diversification', () => {
    const maxSharpe = optimizeApInvestmentPortfolio(analytics, {
      totalCapitalCr: 2000,
      strategy: 'max_sharpe',
      maxSingleDealPct: 30,
      includePolicyIncentives: true,
      simulations: 1500,
    });

    const minVar = optimizeApInvestmentPortfolio(analytics, {
      totalCapitalCr: 2000,
      strategy: 'min_variance',
      maxSingleDealPct: 30,
      includePolicyIncentives: true,
      simulations: 1500,
    });

    const weightSum = maxSharpe.allocations.reduce((s, a) => s + a.weightPct, 0);
    expect(weightSum).toBeGreaterThan(99.8);
    expect(weightSum).toBeLessThan(100.2);

    // Every deal respects single-deal cap
    for (const row of maxSharpe.allocations) {
      expect(row.weightPct).toBeLessThanOrEqual(30.1);
    }

    // Min-variance achieves lower or equal volatility than Max-Sharpe
    expect(minVar.portfolioVolatilityPct).toBeLessThanOrEqual(maxSharpe.portfolioVolatilityPct + 0.05);
    // Max-Sharpe achieves higher or equal Sharpe ratio
    expect(maxSharpe.sharpeRatio).toBeGreaterThanOrEqual(minVar.sharpeRatio - 0.02);
    // Spatial-sectoral diversification strictly lowers correlated portfolio volatility
    expect(maxSharpe.diversificationRatio).toBeGreaterThan(1.05);
    // Expected Shortfall (CVaR-95%) is always <= VaR-95%
    expect(maxSharpe.cvar95IrrPct).toBeLessThanOrEqual(maxSharpe.var95IrrPct + 0.05);
    expect(maxSharpe.efficientFrontier).toHaveLength(19);
  });

  it('demonstrates higher expected portfolio IRR when AP Policy 4.0 incentives are enabled', () => {
    const withPolicy = optimizeApInvestmentPortfolio(analytics, {
      totalCapitalCr: 1500,
      strategy: 'balanced_corridor',
      includePolicyIncentives: true,
      simulations: 1000,
    });
    const withoutPolicy = optimizeApInvestmentPortfolio(analytics, {
      totalCapitalCr: 1500,
      strategy: 'balanced_corridor',
      includePolicyIncentives: false,
      simulations: 1000,
    });

    expect(withPolicy.expectedPortfolioIrrPct).toBeGreaterThan(withoutPolicy.expectedPortfolioIrrPct);
    expect(withPolicy.sharpeRatio).toBeGreaterThan(withoutPolicy.sharpeRatio);
  });

  it('exports formula-safe portfolio tear-sheet CSV for all selected flagship deals', () => {
    const port = optimizeApInvestmentPortfolio(analytics, {
      totalCapitalCr: 1500,
      strategy: 'risk_parity',
      simulations: 800,
    });
    const csv = portfolioTearSheetToCsv(port);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(9); // header + 8 deals
    expect(lines[0]).toContain('Risk_Contribution_Pct');
    expect(csv).toContain('Visakhapatnam');
  });

  it('executes the 10th deterministic AI agent tool optimize_investment_portfolio', () => {
    const outcome = executeDeterministicAgentTool('optimize_investment_portfolio', {
      totalCapitalCr: 2500,
      strategy: 'max_sharpe',
      includePolicyIncentives: true,
    });

    expect(outcome.name).toBe('optimize_investment_portfolio');
    expect(outcome.summary).toContain('Sharpe');
    expect(outcome.citations.some((c) => c.startsWith('POL-IND-2024'))).toBe(true);
    const data = outcome.data as { diversificationRatio: number; allocations: unknown[] };
    expect(data.diversificationRatio).toBeGreaterThan(1);
    expect(data.allocations).toHaveLength(8);
  });

  it('serves validated POST /api/v1/portfolio/optimize and rejects invalid inputs with HTTP 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const okResp = await request(app)
      .post('/api/v1/portfolio/optimize')
      .send({
        totalCapitalCr: 1800,
        strategy: 'risk_parity',
        maxSingleDealPct: 35,
        includePolicyIncentives: true,
        selectedDealIds: ['vizag-it-gcc', 'tirupati-ev-mfg', 'kurnool-solar-bess', 'guntur-food-park'],
      });

    expect(okResp.status).toBe(200);
    expect(okResp.body.success).toBe(true);
    expect(okResp.body.portfolio.allocations).toHaveLength(4);
    expect(okResp.body.portfolio.diversificationRatio).toBeGreaterThan(1);

    const tooFewDeals = await request(app)
      .post('/api/v1/portfolio/optimize')
      .send({ selectedDealIds: ['vizag-it-gcc', 'tirupati-ev-mfg'] });
    expect(tooFewDeals.status).toBe(400);

    const badDealId = await request(app)
      .post('/api/v1/portfolio/optimize')
      .send({ selectedDealIds: ['vizag-it-gcc', 'tirupati-ev-mfg', 'fake-deal'] });
    expect(badDealId.status).toBe(400);

    const badCapital = await request(app)
      .post('/api/v1/portfolio/optimize')
      .send({ totalCapitalCr: 999999 });
    expect(badCapital.status).toBe(400);
  });
});
