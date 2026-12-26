import type { ComputedDistrictAnalytics } from '../types/economic';

export type FiscalPresetId =
  | 'current_baseline'
  | 'frbm_consolidation'
  | 'capex_led_growth'
  | 'revenue_shock_stress';

export interface FiscalSimulationInput {
  preset?: FiscalPresetId;
  nominalGsdpGrowthPct?: number;
  sgstBuoyancy?: number;
  capexTargetGsdpPct?: number;
  revExpRationalizationGsdpPct?: number;
  sdlBorrowingRatePct?: number;
  focusDistrictId?: string;
}

export interface FiscalPresetSpec {
  id: FiscalPresetId;
  label: string;
  shortLabel: string;
  description: string;
  nominalGsdpGrowthPct: number;
  sgstBuoyancy: number;
  capexTargetGsdpPct: number;
  revExpRationalizationGsdpPct: number;
  sdlBorrowingRatePct: number;
}

export const FISCAL_PRESETS: Record<FiscalPresetId, FiscalPresetSpec> = {
  current_baseline: {
    id: 'current_baseline',
    label: 'Status Quo Fiscal Trajectory (2025–2035)',
    shortLabel: 'Baseline Path',
    description: 'Calibrated AP baseline (~11.4% nominal GSDP growth, 1.12 SGST buoyancy, 2.7% GSDP capital outlay).',
    nominalGsdpGrowthPct: 11.4,
    sgstBuoyancy: 1.12,
    capexTargetGsdpPct: 2.7,
    revExpRationalizationGsdpPct: 0.0,
    sdlBorrowingRatePct: 7.5,
  },
  frbm_consolidation: {
    id: 'frbm_consolidation',
    label: 'FRBM Glidepath & Digital Tax Compliance',
    shortLabel: 'FRBM Glidepath',
    description: 'Boosts SGST compliance buoyancy to 1.32, trims revenue deficit to surplus, and locks Debt/GSDP under 30%.',
    nominalGsdpGrowthPct: 12.2,
    sgstBuoyancy: 1.32,
    capexTargetGsdpPct: 3.1,
    revExpRationalizationGsdpPct: 1.1,
    sdlBorrowingRatePct: 7.2,
  },
  capex_led_growth: {
    id: 'capex_led_growth',
    label: 'High-Multiplier Capex & Corridor Push',
    shortLabel: 'Capex-Led Growth',
    description: 'Front-loads 4.2% GSDP capital outlay (Polavaram, Amaravati, VCIC/CBIC) lifting nominal GSDP growth to 13.6%.',
    nominalGsdpGrowthPct: 13.6,
    sgstBuoyancy: 1.24,
    capexTargetGsdpPct: 4.2,
    revExpRationalizationGsdpPct: 0.6,
    sdlBorrowingRatePct: 7.4,
  },
  revenue_shock_stress: {
    id: 'revenue_shock_stress',
    label: 'Growth Slowdown & SDL Rate Spike Stress',
    shortLabel: 'Macro-Rate Stress',
    description: 'Models cyclical nominal slowdown to 8.6%, weak 0.98 buoyancy, and 8.8% SDL borrowing costs.',
    nominalGsdpGrowthPct: 8.6,
    sgstBuoyancy: 0.98,
    capexTargetGsdpPct: 2.3,
    revExpRationalizationGsdpPct: -0.6,
    sdlBorrowingRatePct: 8.8,
  },
};

export interface FiscalYearlyPoint {
  year: number;
  gsdpCr: number;
  ownTaxRevenueCr: number;
  centralTransfersCr: number;
  nonTaxRevenueCr: number;
  totalRevenueReceiptsCr: number;
  revenueExpenditureCr: number;
  interestPaymentsCr: number;
  capitalOutlayCr: number;
  revenueDeficitPctGsdp: number;
  fiscalDeficitPctGsdp: number;
  primaryBalancePctGsdp: number;
  debtStockCr: number;
  debtToGsdpPct: number;
  interestToRevenuePct: number;
  frbmDeficitCompliant: boolean;
}

export interface DistrictFiscalContribution {
  districtId: string;
  districtName: string;
  region: string;
  gddpCurrentCr: number;
  sgstRevenueCr: number;
  stampDutyCr: number;
  exciseAndMvCr: number;
  nonTaxRoyaltyCr: number;
  totalOwnRevenue2025Cr: number;
  projectedOwnRevenue2035Cr: number;
  ownRevenueShareOfStatePct: number;
  taxToGddpPct: number;
  ownTaxPerCapitaRs: number;
  buoyancyTier: 'High-Elasticity Urban/Corridor' | 'Balanced Industrial' | 'Agri-Stabilizing';
}

export interface FiscalSustainabilityResult {
  preset: FiscalPresetId;
  presetLabel: string;
  nominalGsdpGrowthPct: number;
  sgstBuoyancy: number;
  capexTargetGsdpPct: number;
  revExpRationalizationGsdpPct: number;
  sdlBorrowingRatePct: number;
  // Core Executive KPIs
  baselineGsdp2025Cr: number;
  projectedGsdp2035Cr: number;
  baselineOwnTax2025Cr: number;
  projectedOwnTax2035Cr: number;
  ownTaxCagrPct: number;
  debtToGsdp2025Pct: number;
  debtToGsdp2035Pct: number;
  debtRatioChangeBps: number;
  avgFiscalDeficitPctGsdp: number;
  fiscalDeficit2035PctGsdp: number;
  revenueDeficit2035PctGsdp: number;
  interestToRevenue2025Pct: number;
  interestToRevenue2035Pct: number;
  rMinusGSpreadBps: number;
  frbmCompliantYearsCount: number;
  frbmStatusLabel: 'FRBM Compliant & Sustainable' | 'Watchlist — Borderline FRBM' | 'Stress — FRBM Breach Risk';
  safeAnnualCapexHeadroomCr: number;
  yearlyTrajectory: FiscalYearlyPoint[];
  districts: DistrictFiscalContribution[];
  focusDistrict: DistrictFiscalContribution;
}

const PORT_OR_MINERAL_DISTRICTS = new Set([
  'visakhapatnam',
  'kakinada',
  'nellore',
  'ysr-kadapa',
  'kurnool',
  'prakasam',
  'anakapalli',
  'krishna',
]);

const URBAN_CORRIDOR_REAL_ESTATE_DISTRICTS = new Set([
  'visakhapatnam',
  'ntr',
  'guntur',
  'tirupati',
  'kakinada',
  'east-godavari',
  'nellore',
]);

export function simulateFiscalSustainability(
  analytics: ComputedDistrictAnalytics[],
  rawInput: FiscalSimulationInput = {}
): FiscalSustainabilityResult {
  const preset: FiscalPresetId = rawInput.preset ?? 'frbm_consolidation';
  const spec = FISCAL_PRESETS[preset];

  const nominalGsdpGrowthPct = Number(
    Math.max(7.5, Math.min(16.0, rawInput.nominalGsdpGrowthPct ?? spec.nominalGsdpGrowthPct)).toFixed(2)
  );
  const sgstBuoyancy = Number(
    Math.max(0.85, Math.min(1.5, rawInput.sgstBuoyancy ?? spec.sgstBuoyancy)).toFixed(2)
  );
  const capexTargetGsdpPct = Number(
    Math.max(1.5, Math.min(6.0, rawInput.capexTargetGsdpPct ?? spec.capexTargetGsdpPct)).toFixed(2)
  );
  const revExpRationalizationGsdpPct = Number(
    Math.max(-2.0, Math.min(2.5, rawInput.revExpRationalizationGsdpPct ?? spec.revExpRationalizationGsdpPct)).toFixed(2)
  );
  const sdlBorrowingRatePct = Number(
    Math.max(6.0, Math.min(10.0, rawInput.sdlBorrowingRatePct ?? spec.sdlBorrowingRatePct)).toFixed(2)
  );

  const baselineGsdp2025Cr = analytics.reduce((s, a) => s + a.district.gddpCurrentCr, 0);

  // Step 1: Bottom-up 26-district Own-Tax & Non-Tax revenue baseline (calibrated to AP ~6.5% OTR/GSDP + ~0.6% Non-Tax)
  const rawDistricts = analytics.map((a) => {
    const gddp = a.district.gddpCurrentCr;
    const svcFrac = a.district.servicesSharePct / 100;
    const indFrac = a.district.industrySharePct / 100;
    const deiFactor = 0.8 + (a.deiScore / 100) * 0.42;

    const sgst = gddp * (0.015 + 0.038 * svcFrac + 0.032 * indFrac) * deiFactor;
    const stampMult = URBAN_CORRIDOR_REAL_ESTATE_DISTRICTS.has(a.district.id) ? 1.45 : 0.92;
    const stampDuty = gddp * 0.0085 * stampMult * (0.75 + a.dimScores.infrastructure / 200);
    const exciseMv = gddp * (0.0145 + (a.district.perCapitaIncomeRs / 450_000) * 0.008);
    const nonTaxMult = PORT_OR_MINERAL_DISTRICTS.has(a.district.id) ? 1.75 : 0.72;
    const nonTax = gddp * 0.0052 * nonTaxMult;

    const total2025 = sgst + stampDuty + exciseMv + nonTax;
    const buoyancyTier: DistrictFiscalContribution['buoyancyTier'] =
      a.district.servicesSharePct + a.district.industrySharePct >= 72
        ? 'High-Elasticity Urban/Corridor'
        : a.district.agricultureSharePct >= 38
        ? 'Agri-Stabilizing'
        : 'Balanced Industrial';

    return {
      item: a,
      sgst,
      stampDuty,
      exciseMv,
      nonTax,
      total2025,
      buoyancyTier,
    };
  });

  const baselineOwnTax2025Cr = rawDistricts.reduce(
    (s, r) => s + r.sgst + r.stampDuty + r.exciseMv,
    0
  );
  const baselineNonTax2025Cr = rawDistricts.reduce((s, r) => s + r.nonTax, 0);
  const baselineTotalOwn2025Cr = baselineOwnTax2025Cr + baselineNonTax2025Cr;

  // Step 2: 2025-2035 FRBM Sovereign/Sub-National Debt Dynamics Simulation
  // Starting AP state parameters (calibrated to FY25 baseline):
  // Debt/GSDP = 33.4%, Central Devolution + Grants = 5.15% of GSDP, Non-Interest Rev Exp = 11.45% of GSDP
  const startDebtRatio = 0.334;
  let gsdp = baselineGsdp2025Cr;
  let ownTax = baselineOwnTax2025Cr;
  let nonTax = baselineNonTax2025Cr;
  let centralTransfers = gsdp * 0.0515;
  let debtStock = gsdp * startDebtRatio;

  const gRate = nominalGsdpGrowthPct / 100;
  const rRate = sdlBorrowingRatePct / 100;
  const yearlyTrajectory: FiscalYearlyPoint[] = [];

  for (let idx = 0; idx <= 10; idx++) {
    const year = 2025 + idx;
    if (idx > 0) {
      // Capex growth feedback: extra capex above 2.7% adds modest crowding-in GSDP lift
      const capexFeedback = Math.max(-0.004, Math.min(0.009, (capexTargetGsdpPct - 2.7) * 0.0025));
      const effG = Math.max(0.06, gRate + capexFeedback);

      gsdp = gsdp * (1 + effG);
      // Own-Tax compounds by SGST/commercial tax buoyancy elasticity
      const effectiveBuoyancy = sgstBuoyancy * 0.62 + 1.05 * 0.38;
      ownTax = ownTax * (1 + effG * effectiveBuoyancy);
      nonTax = nonTax * (1 + effG * 0.96);
      // Finance Commission vertical + horizontal transfers track national nominal GDP (~10.5% or 0.95*effG)
      centralTransfers = centralTransfers * (1 + Math.min(0.115, effG * 0.92));
    }

    const totalRevenueReceipts = ownTax + nonTax + centralTransfers;
    const interestPayments = debtStock * rRate;

    // Gradual realization of revenue expenditure rationalization over years 1..5
    const rationalProgress = Math.min(1, idx / 5);
    const nonInterestRevExpPct = Math.max(
      8.2,
      11.45 - revExpRationalizationGsdpPct * rationalProgress
    );
    const nonInterestRevExp = gsdp * (nonInterestRevExpPct / 100);
    const revenueExpenditure = nonInterestRevExp + interestPayments;

    // Capital outlay ramps smoothly toward target % of GSDP
    const capexProgress = Math.min(1, idx / 3);
    const activeCapexPct = 2.65 + (capexTargetGsdpPct - 2.65) * capexProgress;
    const capitalOutlay = gsdp * (activeCapexPct / 100);

    const revenueDeficitCr = revenueExpenditure - totalRevenueReceipts;
    const fiscalDeficitCr = revenueDeficitCr + capitalOutlay;
    const primaryBalanceCr = -(fiscalDeficitCr - interestPayments);

    // Update end-of-year debt stock (for next year's interest & end-of-year ratio)
    const endDebtStock = idx === 0 ? debtStock : Math.max(0, debtStock + fiscalDeficitCr);
    const debtToGsdpPct = Number(((endDebtStock / gsdp) * 100).toFixed(2));
    const fiscalDeficitPctGsdp = Number(((fiscalDeficitCr / gsdp) * 100).toFixed(2));
    const revenueDeficitPctGsdp = Number(((revenueDeficitCr / gsdp) * 100).toFixed(2));
    const primaryBalancePctGsdp = Number(((primaryBalanceCr / gsdp) * 100).toFixed(2));
    const interestToRevenuePct = Number(
      ((interestPayments / Math.max(1, totalRevenueReceipts)) * 100).toFixed(1)
    );

    yearlyTrajectory.push({
      year,
      gsdpCr: Math.round(gsdp),
      ownTaxRevenueCr: Math.round(ownTax),
      centralTransfersCr: Math.round(centralTransfers),
      nonTaxRevenueCr: Math.round(nonTax),
      totalRevenueReceiptsCr: Math.round(totalRevenueReceipts),
      revenueExpenditureCr: Math.round(revenueExpenditure),
      interestPaymentsCr: Math.round(interestPayments),
      capitalOutlayCr: Math.round(capitalOutlay),
      revenueDeficitPctGsdp,
      fiscalDeficitPctGsdp,
      primaryBalancePctGsdp,
      debtStockCr: Math.round(endDebtStock),
      debtToGsdpPct,
      interestToRevenuePct,
      frbmDeficitCompliant: fiscalDeficitPctGsdp <= 3.5,
    });

    debtStock = endDebtStock;
  }

  const firstYr = yearlyTrajectory[0];
  const lastYr = yearlyTrajectory[yearlyTrajectory.length - 1];

  const ownTaxGrowthMult = lastYr.ownTaxRevenueCr / Math.max(1, firstYr.ownTaxRevenueCr);
  const ownTaxCagrPct = Number(((Math.pow(ownTaxGrowthMult, 1 / 10) - 1) * 100).toFixed(2));

  // Build 26-district own-revenue contribution table
  const districts: DistrictFiscalContribution[] = rawDistricts
    .map((r) => {
      const tierMult =
        r.buoyancyTier === 'High-Elasticity Urban/Corridor'
          ? 1.07
          : r.buoyancyTier === 'Balanced Industrial'
          ? 1.0
          : 0.91;
      const proj2035 = r.total2025 * ownTaxGrowthMult * tierMult;
      const pop = Math.max(1, r.item.district.populationLakhs * 100_000);
      return {
        districtId: r.item.district.id,
        districtName: r.item.district.name,
        region: r.item.district.region,
        gddpCurrentCr: r.item.district.gddpCurrentCr,
        sgstRevenueCr: Math.round(r.sgst),
        stampDutyCr: Math.round(r.stampDuty),
        exciseAndMvCr: Math.round(r.exciseMv),
        nonTaxRoyaltyCr: Math.round(r.nonTax),
        totalOwnRevenue2025Cr: Math.round(r.total2025),
        projectedOwnRevenue2035Cr: Math.round(proj2035),
        ownRevenueShareOfStatePct: Number(
          ((r.total2025 / Math.max(1, baselineTotalOwn2025Cr)) * 100).toFixed(2)
        ),
        taxToGddpPct: Number(
          (((r.sgst + r.stampDuty + r.exciseMv) / Math.max(1, r.item.district.gddpCurrentCr)) * 100).toFixed(2)
        ),
        ownTaxPerCapitaRs: Math.round(((r.sgst + r.stampDuty + r.exciseMv) * 1e7) / pop),
        buoyancyTier: r.buoyancyTier,
      };
    })
    .sort((a, b) => b.totalOwnRevenue2025Cr - a.totalOwnRevenue2025Cr);

  const avgFiscalDeficitPctGsdp = Number(
    (
      yearlyTrajectory.reduce((s, y) => s + y.fiscalDeficitPctGsdp, 0) / yearlyTrajectory.length
    ).toFixed(2)
  );
  const frbmCompliantYearsCount = yearlyTrajectory.filter((y) => y.frbmDeficitCompliant).length;
  const debtRatioChangeBps = Math.round((lastYr.debtToGsdpPct - firstYr.debtToGsdpPct) * 100);
  const rMinusGSpreadBps = Math.round((sdlBorrowingRatePct - nominalGsdpGrowthPct) * 100);

  let frbmStatusLabel: FiscalSustainabilityResult['frbmStatusLabel'] = 'FRBM Compliant & Sustainable';
  if (lastYr.fiscalDeficitPctGsdp > 4.0 || lastYr.debtToGsdpPct > 38) {
    frbmStatusLabel = 'Stress — FRBM Breach Risk';
  } else if (lastYr.fiscalDeficitPctGsdp > 3.5 || lastYr.debtToGsdpPct > 33.5) {
    frbmStatusLabel = 'Watchlist — Borderline FRBM';
  }

  // Safe annual capital expenditure headroom at 3.5% FRBM ceiling in Year 2 (2026)
  const yr2 = yearlyTrajectory[1];
  const maxDeficitAt35Cr = yr2.gsdpCr * 0.035;
  const yr2RevDeficitCr = yr2.revenueExpenditureCr - yr2.totalRevenueReceiptsCr;
  const safeAnnualCapexHeadroomCr = Math.round(
    Math.max(10_000, Math.min(95_000, maxDeficitAt35Cr - yr2RevDeficitCr))
  );

  const focusDistrict =
    districts.find((d) => d.districtId === rawInput.focusDistrictId) ?? districts[0];

  return {
    preset,
    presetLabel: spec.label,
    nominalGsdpGrowthPct,
    sgstBuoyancy,
    capexTargetGsdpPct,
    revExpRationalizationGsdpPct,
    sdlBorrowingRatePct,
    baselineGsdp2025Cr: Math.round(baselineGsdp2025Cr),
    projectedGsdp2035Cr: lastYr.gsdpCr,
    baselineOwnTax2025Cr: firstYr.ownTaxRevenueCr,
    projectedOwnTax2035Cr: lastYr.ownTaxRevenueCr,
    ownTaxCagrPct,
    debtToGsdp2025Pct: firstYr.debtToGsdpPct,
    debtToGsdp2035Pct: lastYr.debtToGsdpPct,
    debtRatioChangeBps,
    avgFiscalDeficitPctGsdp,
    fiscalDeficit2035PctGsdp: lastYr.fiscalDeficitPctGsdp,
    revenueDeficit2035PctGsdp: lastYr.revenueDeficitPctGsdp,
    interestToRevenue2025Pct: firstYr.interestToRevenuePct,
    interestToRevenue2035Pct: lastYr.interestToRevenuePct,
    rMinusGSpreadBps,
    frbmCompliantYearsCount,
    frbmStatusLabel,
    safeAnnualCapexHeadroomCr,
    yearlyTrajectory,
    districts,
    focusDistrict,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function fiscalSustainabilityToCsv(res: FiscalSustainabilityResult): string {
  const header = [
    'District',
    'Region',
    'GDDP 2025 (INR Cr)',
    'SGST & Commercial Tax (INR Cr)',
    'Stamp Duty & Reg (INR Cr)',
    'Excise & MV Tax (INR Cr)',
    'Non-Tax & Royalty (INR Cr)',
    'Total Own Revenue 2025 (INR Cr)',
    'Projected Own Revenue 2035 (INR Cr)',
    'State Own-Revenue Share (%)',
    'Own Tax / GDDP (%)',
    'Own Tax Per Capita (INR)',
    'Buoyancy Tier',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.gddpCurrentCr,
    d.sgstRevenueCr,
    d.stampDutyCr,
    d.exciseAndMvCr,
    d.nonTaxRoyaltyCr,
    d.totalOwnRevenue2025Cr,
    d.projectedOwnRevenue2035Cr,
    d.ownRevenueShareOfStatePct,
    d.taxToGddpPct,
    d.ownTaxPerCapitaRs,
    d.buoyancyTier,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}
