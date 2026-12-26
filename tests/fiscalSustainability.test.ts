import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { AP_DISTRICTS } from '../src/data/apDistricts';
import { computeAllDistrictAnalytics } from '../src/utils/analytics';
import {
  simulateFiscalSustainability,
  fiscalSustainabilityToCsv,
} from '../src/utils/fiscalSustainabilityEngine';
import { executeDeterministicAgentTool } from '../src/ai/agentTools';
import { createApp } from '../server';

describe('Phase 16 State Fiscal Buoyancy, Own-Tax Mobilization & FRBM Debt Engine', () => {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS);

  it('computes 26-district bottom-up own-tax accounting and 11-year (2025-2035) trajectory accurately', () => {
    const res = simulateFiscalSustainability(analytics, {
      preset: 'current_baseline',
      focusDistrictId: 'visakhapatnam',
    });

    expect(res.districts).toHaveLength(26);
    expect(res.yearlyTrajectory).toHaveLength(11);
    expect(res.yearlyTrajectory[0].year).toBe(2025);
    expect(res.yearlyTrajectory[10].year).toBe(2035);

    const shareSum = res.districts.reduce((s, d) => s + d.ownRevenueShareOfStatePct, 0);
    expect(Math.abs(shareSum - 100)).toBeLessThan(0.5);

    expect(res.baselineGsdp2025Cr).toBeGreaterThan(1_000_000);
    expect(res.projectedGsdp2035Cr).toBeGreaterThan(res.baselineGsdp2025Cr * 2);
    expect(res.projectedOwnTax2035Cr).toBeGreaterThan(res.baselineOwnTax2025Cr * 2);
    expect(res.focusDistrict.districtId).toBe('visakhapatnam');
    expect(res.safeAnnualCapexHeadroomCr).toBeGreaterThanOrEqual(10_000);
    expect(res.safeAnnualCapexHeadroomCr).toBeLessThanOrEqual(95_000);
  });

  it('contrasts FRBM consolidation discipline against macro-rate stress debt dynamics', () => {
    const consolidated = simulateFiscalSustainability(analytics, {
      preset: 'frbm_consolidation',
    });
    const stressed = simulateFiscalSustainability(analytics, {
      preset: 'revenue_shock_stress',
    });

    // Consolidation improves Debt/GSDP, lowers fiscal deficit, improves interest burden, and unlocks higher safe capex
    expect(consolidated.debtToGsdp2035Pct).toBeLessThan(stressed.debtToGsdp2035Pct);
    expect(consolidated.avgFiscalDeficitPctGsdp).toBeLessThan(stressed.avgFiscalDeficitPctGsdp);
    expect(consolidated.interestToRevenue2035Pct).toBeLessThan(stressed.interestToRevenue2035Pct);
    expect(consolidated.frbmCompliantYearsCount).toBeGreaterThan(stressed.frbmCompliantYearsCount);
    expect(consolidated.safeAnnualCapexHeadroomCr).toBeGreaterThan(stressed.safeAnnualCapexHeadroomCr);
    expect(consolidated.frbmStatusLabel).toBe('FRBM Compliant & Sustainable');
    expect(stressed.frbmStatusLabel).toBe('Stress — FRBM Breach Risk');
    // r - g spread should be negative (growth-favorable) under consolidation and much higher under rate stress
    expect(consolidated.rMinusGSpreadBps).toBeLessThan(0);
    expect(stressed.rMinusGSpreadBps).toBeGreaterThan(consolidated.rMinusGSpreadBps);
  });

  it('exports formula-injection-safe CSV for all 26 districts', () => {
    const res = simulateFiscalSustainability(analytics, { preset: 'capex_led_growth' });
    const mutated = {
      ...res,
      districts: res.districts.map((d, i) => (i === 0 ? { ...d, districtName: '=CMD|calc' } : d)),
    };
    const csv = fiscalSustainabilityToCsv(mutated);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(27);
    expect(lines[0]).toContain('SGST & Commercial Tax (INR Cr)');
    expect(lines[1].startsWith("'=CMD|calc,")).toBe(true);
  });

  it('executes the 13th deterministic AI agent tool simulate_state_fiscal_frbm', () => {
    const out = executeDeterministicAgentTool('simulate_state_fiscal_frbm', {
      preset: 'capex_led_growth',
      nominalGsdpGrowthPct: 13.2,
      sgstBuoyancy: 1.28,
      focusDistrictId: 'ntr',
    });

    expect(out.name).toBe('simulate_state_fiscal_frbm');
    const data = out.data as {
      preset: string;
      debtToGsdp2035Pct: number;
      safeAnnualCapexHeadroomCr: number;
      frbmStatusLabel: string;
      focusDistrict: { districtId: string };
      top6OwnTaxDistricts: unknown[];
    };
    expect(data.preset).toBe('capex_led_growth');
    expect(data.debtToGsdp2035Pct).toBeGreaterThan(15);
    expect(data.safeAnnualCapexHeadroomCr).toBeGreaterThanOrEqual(10_000);
    expect(data.focusDistrict.districtId).toBe('ntr');
    expect(data.top6OwnTaxDistricts).toHaveLength(6);

    const bad = executeDeterministicAgentTool('simulate_state_fiscal_frbm', {
      nominalGsdpGrowthPct: 50,
    });
    expect((bad.data as { error?: string }).error).toBeTruthy();
  });

  it('serves validated POST /api/v1/fiscal/sustainability and rejects invalid payloads with 400', async () => {
    const app = createApp({ aiRateLimitMax: 50 });

    const ok = await request(app).post('/api/v1/fiscal/sustainability').send({
      preset: 'frbm_consolidation',
      nominalGsdpGrowthPct: 12.5,
      sgstBuoyancy: 1.3,
      capexTargetGsdpPct: 3.2,
      revExpRationalizationGsdpPct: 1.0,
      sdlBorrowingRatePct: 7.3,
      focusDistrictId: 'guntur',
    });

    expect(ok.status).toBe(200);
    expect(ok.body.success).toBe(true);
    expect(ok.body.fiscal.districts).toHaveLength(26);
    expect(ok.body.fiscal.yearlyTrajectory).toHaveLength(11);
    expect(ok.body.fiscal.focusDistrict.districtId).toBe('guntur');
    expect(ok.body.fiscal.frbmStatusLabel).toBe('FRBM Compliant & Sustainable');

    const badDistrict = await request(app).post('/api/v1/fiscal/sustainability').send({
      focusDistrictId: 'invalid-district-id',
    });
    expect(badDistrict.status).toBe(400);

    const badRate = await request(app).post('/api/v1/fiscal/sustainability').send({
      sdlBorrowingRatePct: 18.5,
    });
    expect(badRate.status).toBe(400);
  });
});
