import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';

export type Vision2047Pathway =
  | 'baseline_trend'
  | 'swarna_andhra_2047'
  | 'convergence_first'
  | 'climate_constrained';

export interface Vision2047Input {
  pathway?: Vision2047Pathway;
  targetGsdp2047LakhCr?: number;
  industrialCagrBoostPct?: number;
  servicesCagrBoostPct?: number;
  agriProductivityBoostPct?: number;
  convergenceTransferIntensity?: number; // 0 to 1
  usdInrRate?: number;
}

export interface Vision2047AnnualPoint {
  year: number;
  gsdpCr: number;
  gsdpLakhCr: number;
  gsdpUsdBillion: number;
  agriGvaLakhCr: number;
  industryGvaLakhCr: number;
  servicesGvaLakhCr: number;
  agriSharePct: number;
  industrySharePct: number;
  servicesSharePct: number;
  weightedPciRs: number;
  weightedPciUsd: number;
  pciGini: number;
  coastalPciRs: number;
  northAndhraPciRs: number;
  rayalaseemaPciRs: number;
}

export interface Vision2047DistrictRow {
  rank2047: number;
  districtId: string;
  districtName: string;
  region: RegionName;
  gddp2025Cr: number;
  gddp2034Cr: number;
  gddp2047Cr: number;
  gddp2047UsdBillion: number;
  pci2025Rs: number;
  pci2047Rs: number;
  pci2047Usd: number;
  impliedCagrPct: number;
  cagrGapToTargetPct: number;
  nonAgriShare2025Pct: number;
  nonAgriShare2047Pct: number;
  shareOfState2047Pct: number;
}

export interface Vision2047RegionSummary {
  region: RegionName;
  districtCount: number;
  gsdp2025LakhCr: number;
  gsdp2034LakhCr: number;
  gsdp2047LakhCr: number;
  share2025Pct: number;
  share2047Pct: number;
  pci2025Rs: number;
  pci2047Rs: number;
  impliedCagrPct: number;
}

export interface Vision2047SimulationResult {
  pathway: Vision2047Pathway;
  pathwayLabel: string;
  usdInrRate: number;
  targetGsdp2047LakhCr: number;
  targetGsdp2047UsdTrillion: number;
  gsdp2025LakhCr: number;
  gsdp2034LakhCr: number;
  gsdp2047LakhCr: number;
  gsdp2047UsdTrillion: number;
  targetAchievementPct: number;
  targetGapLakhCr: number;
  impliedStateCagrPct: number;
  requiredStateCagrPct: number;
  cagrShortfallPct: number;
  pci2025Rs: number;
  pci2047Rs: number;
  pci2047Usd: number;
  pciMultiple2047: number;
  gini2025: number;
  gini2047: number;
  giniChangeBps: number;
  betaConvergenceSlope: number; // negative = poor districts growing faster than rich districts
  yearCrosses1TrillionUsd: number | null;
  yearCrosses2TrillionUsd: number | null;
  structuralShift2025To2047: {
    agriStartPct: number;
    agriEndPct: number;
    industryStartPct: number;
    industryEndPct: number;
    servicesStartPct: number;
    servicesEndPct: number;
  };
  annualTrajectory: Vision2047AnnualPoint[];
  regionalSummary: Vision2047RegionSummary[];
  districts: Vision2047DistrictRow[];
  effectiveLevers: {
    industrialCagrBoostPct: number;
    servicesCagrBoostPct: number;
    agriProductivityBoostPct: number;
    convergenceTransferIntensity: number;
  };
  methodologyNote: string;
}

export const VISION_2047_PATHWAYS: Record<
  Vision2047Pathway,
  {
    label: string;
    summary: string;
    industrialCagrBoostPct: number;
    servicesCagrBoostPct: number;
    agriProductivityBoostPct: number;
    convergenceTransferIntensity: number;
  }
> = {
  baseline_trend: {
    label: 'Baseline Historical Trend',
    summary: 'Continues 2019–25 district growth momentum with modest structural modernisation.',
    industrialCagrBoostPct: 0.4,
    servicesCagrBoostPct: 0.6,
    agriProductivityBoostPct: 0.2,
    convergenceTransferIntensity: 0.2,
  },
  swarna_andhra_2047: {
    label: 'Swarna Andhra @ 2047',
    summary: 'High-investment VCIC/CBIC/HBIC manufacturing, GCC/AI services expansion, and clean energy acceleration.',
    industrialCagrBoostPct: 3.4,
    servicesCagrBoostPct: 3.2,
    agriProductivityBoostPct: 1.5,
    convergenceTransferIntensity: 0.55,
  },
  convergence_first: {
    label: 'Regional Convergence Priority',
    summary: 'Targets aggressive catch-up in Rayalaseema, North Andhra, and Tribal belts to compress PCI inequality.',
    industrialCagrBoostPct: 2.2,
    servicesCagrBoostPct: 2.1,
    agriProductivityBoostPct: 2.3,
    convergenceTransferIntensity: 0.9,
  },
  climate_constrained: {
    label: 'Climate & External Headwinds',
    summary: 'Models recurrent Bay of Bengal cyclones, monsoon volatility, and softer global export demand.',
    industrialCagrBoostPct: -0.9,
    servicesCagrBoostPct: -0.6,
    agriProductivityBoostPct: -1.1,
    convergenceTransferIntensity: 0.15,
  },
};

function computeWeightedGini(pairs: Array<{ pci: number; pop: number }>): number {
  const valid = pairs.filter((p) => p.pci > 0 && p.pop > 0).sort((a, b) => a.pci - b.pci);
  const totalPop = valid.reduce((s, p) => s + p.pop, 0);
  const totalIncome = valid.reduce((s, p) => s + p.pci * p.pop, 0);
  if (totalPop <= 0 || totalIncome <= 0) return 0;

  let cumIncomePrev = 0;
  let areaUnderLorenz = 0;
  for (const p of valid) {
    const wPop = p.pop / totalPop;
    const wInc = (p.pci * p.pop) / totalIncome;
    const cumIncomeCurr = cumIncomePrev + wInc;
    areaUnderLorenz += wPop * ((cumIncomePrev + cumIncomeCurr) / 2);
    cumIncomePrev = cumIncomeCurr;
  }
  return Number(Math.max(0, Math.min(1, 1 - 2 * areaUnderLorenz)).toFixed(4));
}

function computeOlsSlope(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return 0;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) * (xs[i] - mx);
  }
  return den > 1e-9 ? Number((num / den).toFixed(4)) : 0;
}

export function simulateSwarnaAndhra2047(
  analytics: ComputedDistrictAnalytics[],
  input: Vision2047Input = {}
): Vision2047SimulationResult {
  const pathway: Vision2047Pathway = input.pathway ?? 'swarna_andhra_2047';
  const preset = VISION_2047_PATHWAYS[pathway];

  const targetGsdp2047LakhCr = Number(
    Math.max(60, Math.min(350, input.targetGsdp2047LakhCr ?? 195)).toFixed(1)
  );
  const industrialCagrBoostPct = Number(
    Math.max(-3, Math.min(6, input.industrialCagrBoostPct ?? preset.industrialCagrBoostPct)).toFixed(2)
  );
  const servicesCagrBoostPct = Number(
    Math.max(-3, Math.min(6, input.servicesCagrBoostPct ?? preset.servicesCagrBoostPct)).toFixed(2)
  );
  const agriProductivityBoostPct = Number(
    Math.max(-3, Math.min(4.5, input.agriProductivityBoostPct ?? preset.agriProductivityBoostPct)).toFixed(2)
  );
  const convergenceTransferIntensity = Number(
    Math.max(0, Math.min(1, input.convergenceTransferIntensity ?? preset.convergenceTransferIntensity)).toFixed(2)
  );
  const usdInrRate = Number(Math.max(70, Math.min(115, input.usdInrRate ?? 84)).toFixed(1));

  const startYear = 2025;
  const endYear = 2047;
  const horizon = endYear - startYear; // 22 years

  // Initial state per district
  const stateTotalPop2025 = analytics.reduce((s, a) => s + a.district.populationLakhs, 0);
  const stateWeightedPci2025 =
    analytics.reduce((s, a) => s + a.district.perCapitaIncomeRs * a.district.populationLakhs, 0) /
    Math.max(1, stateTotalPop2025);

  interface DistrictSimState {
    item: ComputedDistrictAnalytics;
    agriCr: number;
    indCr: number;
    servCr: number;
    popLakhs: number;
    gddp2025Cr: number;
    pci2025Rs: number;
    gddp2034Cr: number;
    nonAgri2025Pct: number;
  }

  const states: DistrictSimState[] = analytics.map((item) => {
    const d = item.district;
    const g = d.gddpCurrentCr;
    const sumShare = Math.max(1, d.agricultureSharePct + d.industrySharePct + d.servicesSharePct);
    const agriShare = d.agricultureSharePct / sumShare;
    const indShare = d.industrySharePct / sumShare;
    const servShare = d.servicesSharePct / sumShare;

    return {
      item,
      agriCr: g * agriShare,
      indCr: g * indShare,
      servCr: g * servShare,
      popLakhs: d.populationLakhs,
      gddp2025Cr: g,
      pci2025Rs: d.perCapitaIncomeRs,
      gddp2034Cr: g,
      nonAgri2025Pct: Number(((indShare + servShare) * 100).toFixed(1)),
    };
  });

  const annualTrajectory: Vision2047AnnualPoint[] = [];
  let yearCrosses1TrillionUsd: number | null = null;
  let yearCrosses2TrillionUsd: number | null = null;

  const recordAnnualPoint = (year: number) => {
    let gsdpCr = 0;
    let agriCr = 0;
    let indCr = 0;
    let servCr = 0;
    let totalPop = 0;
    let weightedPciNum = 0;
    const giniPairs: Array<{ pci: number; pop: number }> = [];

    const regAcc: Record<RegionName, { inc: number; pop: number }> = {
      'Coastal Andhra': { inc: 0, pop: 0 },
      'North Andhra': { inc: 0, pop: 0 },
      Rayalaseema: { inc: 0, pop: 0 },
    };

    for (const st of states) {
      const g = st.agriCr + st.indCr + st.servCr;
      // Preserve smooth PCI continuity from 2025 reported PCI
      const pci =
        st.pci2025Rs *
        (g / Math.max(1, st.gddp2025Cr)) /
        (st.popLakhs / Math.max(0.1, st.item.district.populationLakhs));

      gsdpCr += g;
      agriCr += st.agriCr;
      indCr += st.indCr;
      servCr += st.servCr;
      totalPop += st.popLakhs;
      weightedPciNum += pci * st.popLakhs;
      giniPairs.push({ pci, pop: st.popLakhs });

      const r = st.item.district.region;
      regAcc[r].inc += pci * st.popLakhs;
      regAcc[r].pop += st.popLakhs;
    }

    const gsdpLakhCr = gsdpCr / 100_000;
    // 1 Lakh Cr INR = 1,000,000,000,000 INR = (1000 / usdInrRate) USD Billion
    const gsdpUsdBillion = (gsdpLakhCr * 1000) / usdInrRate;
    const weightedPciRs = Math.round(weightedPciNum / Math.max(1, totalPop));
    const weightedPciUsd = Math.round(weightedPciRs / usdInrRate);
    const pciGini = computeWeightedGini(giniPairs);

    if (yearCrosses1TrillionUsd === null && gsdpUsdBillion >= 1000) {
      yearCrosses1TrillionUsd = year;
    }
    if (yearCrosses2TrillionUsd === null && gsdpUsdBillion >= 2000) {
      yearCrosses2TrillionUsd = year;
    }

    annualTrajectory.push({
      year,
      gsdpCr: Math.round(gsdpCr),
      gsdpLakhCr: Number(gsdpLakhCr.toFixed(2)),
      gsdpUsdBillion: Number(gsdpUsdBillion.toFixed(1)),
      agriGvaLakhCr: Number((agriCr / 100_000).toFixed(2)),
      industryGvaLakhCr: Number((indCr / 100_000).toFixed(2)),
      servicesGvaLakhCr: Number((servCr / 100_000).toFixed(2)),
      agriSharePct: Number(((agriCr / Math.max(1, gsdpCr)) * 100).toFixed(1)),
      industrySharePct: Number(((indCr / Math.max(1, gsdpCr)) * 100).toFixed(1)),
      servicesSharePct: Number(((servCr / Math.max(1, gsdpCr)) * 100).toFixed(1)),
      weightedPciRs,
      weightedPciUsd,
      pciGini,
      coastalPciRs: Math.round(regAcc['Coastal Andhra'].inc / Math.max(1, regAcc['Coastal Andhra'].pop)),
      northAndhraPciRs: Math.round(regAcc['North Andhra'].inc / Math.max(1, regAcc['North Andhra'].pop)),
      rayalaseemaPciRs: Math.round(regAcc.Rayalaseema.inc / Math.max(1, regAcc.Rayalaseema.pop)),
    });
  };

  // Record 2025 base year
  recordAnnualPoint(startYear);

  // Step year by year 2026..2047
  for (let year = startYear + 1; year <= endYear; year++) {
    const t = year - startYear;
    // Gentle long-run Solow maturation damping in decade 2 (2036–2047)
    const maturationFactor = t <= 10 ? 1.0 : Math.max(0.86, 1 - (t - 10) * 0.011);

    // Current mean state PCI for dynamic β-convergence
    let currStateInc = 0;
    let currStatePop = 0;
    for (const st of states) {
      const g = st.agriCr + st.indCr + st.servCr;
      const pci =
        st.pci2025Rs *
        (g / Math.max(1, st.gddp2025Cr)) /
        (st.popLakhs / Math.max(0.1, st.item.district.populationLakhs));
      currStateInc += pci * st.popLakhs;
      currStatePop += st.popLakhs;
    }
    const currMeanPci = currStateInc / Math.max(1, currStatePop);

    const stateAvgRealGrowth =
      analytics.reduce((s, a) => s + a.district.realGrowthPct, 0) / Math.max(1, analytics.length);

    for (const st of states) {
      const d = st.item.district;
      const g = st.agriCr + st.indCr + st.servCr;
      const currPci =
        st.pci2025Rs *
        (g / Math.max(1, st.gddp2025Cr)) /
        (st.popLakhs / Math.max(0.1, d.populationLakhs));

      // Solow β-convergence catch-up: diffuses frontier TFP growth + channels corridor/CAPEX catch-up to lagging districts
      const relativeGap = Math.max(-0.4, Math.min(0.75, (currMeanPci - currPci) / Math.max(1, currMeanPci)));
      const tfpBlend = 0.65 * convergenceTransferIntensity;
      const rawBaseGrowth = Math.max(5.2, Math.min(11.2, d.realGrowthPct));
      const baseGrowth = (1 - tfpBlend) * rawBaseGrowth + tfpBlend * stateAvgRealGrowth;
      const convergenceBonusPct = relativeGap * 6.8 * convergenceTransferIntensity;

      const agriRate =
        Math.max(1.5, Math.min(13.5, baseGrowth * 0.68 + agriProductivityBoostPct + convergenceBonusPct * 0.85)) *
        maturationFactor;
      const indRate =
        Math.max(2.5, Math.min(18.0, baseGrowth * 1.1 + industrialCagrBoostPct + convergenceBonusPct * 1.15)) *
        maturationFactor;
      const servRate =
        Math.max(3.0, Math.min(17.5, baseGrowth * 1.06 + servicesCagrBoostPct + convergenceBonusPct * 0.95)) *
        maturationFactor;

      st.agriCr *= 1 + agriRate / 100;
      st.indCr *= 1 + indRate / 100;
      st.servCr *= 1 + servRate / 100;

      // Demographically realistic slowing AP population growth (0.72% -> 0.35% by 2047)
      const popRatePct = Math.max(0.28, 0.72 - t * 0.017) * (d.urbanisationPct >= 40 ? 1.08 : 0.95);
      st.popLakhs *= 1 + popRatePct / 100;

      if (year === 2034) {
        st.gddp2034Cr = st.agriCr + st.indCr + st.servCr;
      }
    }

    recordAnnualPoint(year);
  }

  const firstPt = annualTrajectory[0];
  const pt2034 = annualTrajectory.find((p) => p.year === 2034) ?? firstPt;
  const finalPt = annualTrajectory[annualTrajectory.length - 1];

  const impliedStateCagrPct = Number(
    ((Math.pow(finalPt.gsdpLakhCr / Math.max(0.01, firstPt.gsdpLakhCr), 1 / horizon) - 1) * 100).toFixed(2)
  );
  const requiredStateCagrPct = Number(
    ((Math.pow(targetGsdp2047LakhCr / Math.max(0.01, firstPt.gsdpLakhCr), 1 / horizon) - 1) * 100).toFixed(2)
  );
  const cagrShortfallPct = Number((requiredStateCagrPct - impliedStateCagrPct).toFixed(2));
  const targetAchievementPct = Number(
    ((finalPt.gsdpLakhCr / Math.max(1, targetGsdp2047LakhCr)) * 100).toFixed(1)
  );
  const targetGapLakhCr = Number((finalPt.gsdpLakhCr - targetGsdp2047LakhCr).toFixed(2));
  const targetGsdp2047UsdTrillion = Number(((targetGsdp2047LakhCr * 1000) / usdInrRate / 1000).toFixed(2));
  const gsdp2047UsdTrillion = Number((finalPt.gsdpUsdBillion / 1000).toFixed(2));

  // Build 26-district 2047 table & β-convergence regression (PCI CAGR vs log(PCI_2025))
  const logInitPcis: number[] = [];
  const pciCagrs: number[] = [];

  const districtsRaw: Vision2047DistrictRow[] = states.map((st) => {
    const g2047 = st.agriCr + st.indCr + st.servCr;
    const pci2047 = Math.round(
      st.pci2025Rs *
        (g2047 / Math.max(1, st.gddp2025Cr)) /
        (st.popLakhs / Math.max(0.1, st.item.district.populationLakhs))
    );
    const impliedCagr = Number(
      ((Math.pow(g2047 / Math.max(1, st.gddp2025Cr), 1 / horizon) - 1) * 100).toFixed(2)
    );
    const pciCagr = (Math.pow(pci2047 / Math.max(1, st.pci2025Rs), 1 / horizon) - 1) * 100;
    logInitPcis.push(Math.log(Math.max(1, st.pci2025Rs)));
    pciCagrs.push(pciCagr);

    const nonAgri2047Pct = Number((((st.indCr + st.servCr) / Math.max(1, g2047)) * 100).toFixed(1));
    const gddp2047UsdBillion = Number(((g2047 / 100_000) * (1000 / usdInrRate)).toFixed(2));

    return {
      rank2047: 0,
      districtId: st.item.district.id,
      districtName: st.item.district.name,
      region: st.item.district.region,
      gddp2025Cr: Math.round(st.gddp2025Cr),
      gddp2034Cr: Math.round(st.gddp2034Cr),
      gddp2047Cr: Math.round(g2047),
      gddp2047UsdBillion,
      pci2025Rs: Math.round(st.pci2025Rs),
      pci2047Rs: pci2047,
      pci2047Usd: Math.round(pci2047 / usdInrRate),
      impliedCagrPct: impliedCagr,
      cagrGapToTargetPct: Number((requiredStateCagrPct - impliedCagr).toFixed(2)),
      nonAgriShare2025Pct: st.nonAgri2025Pct,
      nonAgriShare2047Pct: nonAgri2047Pct,
      shareOfState2047Pct: Number(((g2047 / Math.max(1, finalPt.gsdpCr)) * 100).toFixed(2)),
    };
  });

  districtsRaw.sort((a, b) => b.gddp2047Cr - a.gddp2047Cr);
  districtsRaw.forEach((row, idx) => {
    row.rank2047 = idx + 1;
  });

  const betaConvergenceSlope = computeOlsSlope(logInitPcis, pciCagrs);

  // Regional summary
  const regions: RegionName[] = ['Coastal Andhra', 'Rayalaseema', 'North Andhra'];
  const regionalSummary: Vision2047RegionSummary[] = regions.map((region) => {
    const subset = states.filter((s) => s.item.district.region === region);
    const g25 = subset.reduce((s, x) => s + x.gddp2025Cr, 0);
    const g34 = subset.reduce((s, x) => s + x.gddp2034Cr, 0);
    const g47 = subset.reduce((s, x) => s + x.agriCr + x.indCr + x.servCr, 0);

    const pop25 = subset.reduce((s, x) => s + x.item.district.populationLakhs, 0);
    const pci25 = Math.round(
      subset.reduce((s, x) => s + x.pci2025Rs * x.item.district.populationLakhs, 0) / Math.max(1, pop25)
    );
    const pop47 = subset.reduce((s, x) => s + x.popLakhs, 0);
    const pci47 = Math.round(
      subset.reduce((s, x) => {
        const gg = x.agriCr + x.indCr + x.servCr;
        const p =
          x.pci2025Rs *
          (gg / Math.max(1, x.gddp2025Cr)) /
          (x.popLakhs / Math.max(0.1, x.item.district.populationLakhs));
        return s + p * x.popLakhs;
      }, 0) / Math.max(1, pop47)
    );

    return {
      region,
      districtCount: subset.length,
      gsdp2025LakhCr: Number((g25 / 100_000).toFixed(2)),
      gsdp2034LakhCr: Number((g34 / 100_000).toFixed(2)),
      gsdp2047LakhCr: Number((g47 / 100_000).toFixed(2)),
      share2025Pct: Number(((g25 / Math.max(1, firstPt.gsdpCr)) * 100).toFixed(1)),
      share2047Pct: Number(((g47 / Math.max(1, finalPt.gsdpCr)) * 100).toFixed(1)),
      pci2025Rs: pci25,
      pci2047Rs: pci47,
      impliedCagrPct: Number(((Math.pow(g47 / Math.max(1, g25), 1 / horizon) - 1) * 100).toFixed(2)),
    };
  });

  const giniChangeBps = Math.round((finalPt.pciGini - firstPt.pciGini) * 10_000);

  return {
    pathway,
    pathwayLabel: preset.label,
    usdInrRate,
    targetGsdp2047LakhCr,
    targetGsdp2047UsdTrillion,
    gsdp2025LakhCr: firstPt.gsdpLakhCr,
    gsdp2034LakhCr: pt2034.gsdpLakhCr,
    gsdp2047LakhCr: finalPt.gsdpLakhCr,
    gsdp2047UsdTrillion,
    targetAchievementPct,
    targetGapLakhCr,
    impliedStateCagrPct,
    requiredStateCagrPct,
    cagrShortfallPct,
    pci2025Rs: Math.round(stateWeightedPci2025),
    pci2047Rs: finalPt.weightedPciRs,
    pci2047Usd: finalPt.weightedPciUsd,
    pciMultiple2047: Number((finalPt.weightedPciRs / Math.max(1, stateWeightedPci2025)).toFixed(2)),
    gini2025: firstPt.pciGini,
    gini2047: finalPt.pciGini,
    giniChangeBps,
    betaConvergenceSlope,
    yearCrosses1TrillionUsd,
    yearCrosses2TrillionUsd,
    structuralShift2025To2047: {
      agriStartPct: firstPt.agriSharePct,
      agriEndPct: finalPt.agriSharePct,
      industryStartPct: firstPt.industrySharePct,
      industryEndPct: finalPt.industrySharePct,
      servicesStartPct: firstPt.servicesSharePct,
      servicesEndPct: finalPt.servicesSharePct,
    },
    annualTrajectory,
    regionalSummary,
    districts: districtsRaw,
    effectiveLevers: {
      industrialCagrBoostPct,
      servicesCagrBoostPct,
      agriProductivityBoostPct,
      convergenceTransferIntensity,
    },
    methodologyNote:
      'Bottom-up 26-district sectoral compounding model (2025–2047) with Solow β-convergence catch-up, demographic slowing, and population-weighted PCI Gini tracking. Conditional macro scenarios are analytical decision-support simulations and not official GSDP forecasts.',
  };
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  const formulaSafe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(formulaSafe)
    ? `"${formulaSafe.replace(/"/g, '""')}"`
    : formulaSafe;
}

export function vision2047ToCsv(res: Vision2047SimulationResult): string {
  const headers = [
    'Rank_2047',
    'District_ID',
    'District_Name',
    'Region',
    'Pathway',
    'GDDP_2025_Cr',
    'GDDP_2034_Cr',
    'GDDP_2047_Cr',
    'GDDP_2047_USD_Bn',
    'PCI_2025_INR',
    'PCI_2047_INR',
    'PCI_2047_USD',
    'Implied_CAGR_Pct',
    'CAGR_Gap_To_State_Target_Pct',
    'NonAgri_Share_2025_Pct',
    'NonAgri_Share_2047_Pct',
    'State_Share_2047_Pct',
  ];

  const lines = [
    headers.join(','),
    ...res.districts.map((d) =>
      [
        d.rank2047,
        d.districtId,
        d.districtName,
        d.region,
        res.pathway,
        d.gddp2025Cr,
        d.gddp2034Cr,
        d.gddp2047Cr,
        d.gddp2047UsdBillion,
        d.pci2025Rs,
        d.pci2047Rs,
        d.pci2047Usd,
        d.impliedCagrPct,
        d.cagrGapToTargetPct,
        d.nonAgriShare2025Pct,
        d.nonAgriShare2047Pct,
        d.shareOfState2047Pct,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\n');
}
