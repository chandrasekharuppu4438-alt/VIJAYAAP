import type {
  CanonicalDistrict26,
  DistrictGddp2023_24,
  Livestock13District2019,
  LivestockStateSeriesRow,
  StateFiscalYearSummary,
  StateRevenueHeadRow,
  StateSectoralExpenditureRow,
} from '../pipeline/types';

export interface RegionalComparisonRow {
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  districtCount: number;
  totalGddp2023_24Cr: number;
  stateGddpSharePct: number;
  weightedPerCapitaRs: number;
  totalGeoAreaSqKm: number;
  economicDensityCrPerSqKm: number;
  totalMandals2022: number;
  totalLgdVillages: number;
}

export interface DistrictGapAndReadinessRow {
  district26Id: string;
  district26Name: string;
  lgdDistrictCode: number;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  nominalGddp2023_24Cr: number;
  gddpRank: number;
  perCapitaGdp2023_24Rs: number;
  pciRank: number;
  pciGapVsStateAvgRs: number;
  pciGapVsStateAvgPct: number;
  pciRatioVsIndia2023_24: number;
  geoAreaSqKm: number;
  economicDensityCrPerSqKm: number;
  lgdVillagesCount: number;
  villagesPer100SqKm: number;
  developmentTier: 'Frontrunner (>120% AP PCI)' | 'Upper-Middle (95–120%)' | 'Transition (75–95%)' | 'Catch-Up Priority (<75%)';
  evidenceBasedOpportunityScore: number;
  evidenceBasedOpportunityRank: number;
  pendingInputsNote: string;
}

export interface LivestockSpecialization13Row {
  oldDistrict13LgdCode: number;
  oldDistrict13Name: string;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  cattle2019: number;
  buffalo2019: number;
  sheep2019: number;
  goat2019: number;
  totalMajorLivestock2019: number;
  stateSharePct: number;
  cattleLq: number;
  buffaloLq: number;
  sheepLq: number;
  goatLq: number;
  dominantSpeciesProfile: string;
}

export interface FiscalSustainabilityMetrics {
  fiscalYear: string;
  estimateStage: string;
  fiscalDeficitPctGsdp: number | null;
  frbmNormPct: number;
  frbmBreachPctPoints: number | null;
  revenueDeficitPctGsdp: number | null;
  capexToNetExpenditurePct: number | null;
  interestToRevenueReceiptsPct: number | null;
  pensionAndInterestToRevenueReceiptsPct: number | null;
  ownTaxToRevenueReceiptsPct: number | null;
  borrowingsToNetExpenditurePct: number | null;
}

export interface DistrictForecastScenarioRow {
  district26Id: string;
  district26Name: string;
  region: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
  base2023_24GddpCr: number;
  base2023_24PciRs: number;
  scenario: 'Conservative' | 'Baseline' | 'Accelerated';
  assumedRealCagrPct: number;
  projected2030_31GddpRealCr: number;
  projected2030_31RangeLowCr: number;
  projected2030_31RangeHighCr: number;
  projected2047GddpRealCr: number;
  projected2047RangeLowCr: number;
  projected2047RangeHighCr: number;
  projected2047RealPciRs: number;
  uncertaintyDisclosure: string;
}

export interface AdvancedIntelligenceModelReady {
  generatedAt: string;
  methodologyGuardrail: string;
  economicComparison2023_24: {
    stateTotalGddpCr: number;
    stateAvgPerCapitaRs: number;
    indiaPerCapita2023_24Rs: number;
    top5DistrictSharePct: number;
    bottom5DistrictSharePct: number;
    pciMaxToMinRatio: number;
    districtPciGini: number;
    regionalBreakdown: RegionalComparisonRow[];
  };
  districtGapAndOpportunityMatrix: DistrictGapAndReadinessRow[];
  sectoralSpecialization: {
    stateVerified2024_25Fae: {
      agricultureSharePct: number;
      industrySharePct: number;
      servicesSharePct: number;
      agricultureRealGrowthPct: number;
      industryRealGrowthPct: number;
      servicesRealGrowthPct: number;
    };
    districtLevelSectoralGvaStatus: 'PENDING_OFFICIAL_DES_EXCEL_TABLES';
    livestock13DistrictSpecialization2019: LivestockSpecialization13Row[];
    livestockStateCagr2007to2019Pct: {
      cattleCagrPct: number;
      buffaloCagrPct: number;
      sheepCagrPct: number;
      goatCagrPct: number;
    };
  };
  fiscalSustainability: {
    yearlyDiagnostics: FiscalSustainabilityMetrics[];
    cagOffBudgetBorrowingsCr: number;
    cagOffBudgetAsOfDate: string;
    historicalCapexExecutionPct: number;
    topSectoralAllocations2024_25Be: Array<{ sector: string; be2024_25Cr: number; shareOfNetExpPct: number }>;
    districtFiscalStatus: 'UNAVAILABLE_PENDING_CFMS_EXPORTS';
  };
  forecastScenarios2031AndVision2047: {
    stateBaseline2023_24Cr: number;
    stateVision2047Scenarios: Array<{
      scenario: 'Conservative' | 'Baseline' | 'Accelerated';
      assumedRealCagrPct: number;
      state2030_31RealGsdpLakhCr: number;
      state2047RealGsdpLakhCr: number;
      state2047RangeLowLakhCr: number;
      state2047RangeHighLakhCr: number;
      uncertaintyBandPctAt2047: number;
    }>;
    districtScenarios: DistrictForecastScenarioRow[];
    forecastLimitations: string[];
  };
}

function computeGini(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const mean = sorted.reduce((s, v) => s + v, 0) / Math.max(1, n);
  if (mean <= 0) return 0;
  let diffSum = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      diffSum += Math.abs(sorted[i] - sorted[j]);
    }
  }
  return Number((diffSum / (2 * n * n * mean)).toFixed(4));
}

function computeCagrPct(startVal: number, endVal: number, years: number): number {
  if (startVal <= 0 || endVal <= 0 || years <= 0) return 0;
  return Number(((Math.pow(endVal / startVal, 1 / years) - 1) * 100).toFixed(2));
}

function minMaxScore(value: number, min: number, max: number): number {
  if (max <= min) return 50;
  return Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
}

export function computeAdvancedIntelligence(input: {
  districts26Master: CanonicalDistrict26[];
  districts26Gddp: DistrictGddp2023_24[];
  livestock13: Livestock13District2019[];
  livestockStateSeries: LivestockStateSeriesRow[];
  fiscalHeadline: StateFiscalYearSummary[];
  revenueHeads: StateRevenueHeadRow[];
  sectoralAllocations: StateSectoralExpenditureRow[];
  cagOffBudgetBorrowingsCr: number;
  cagOffBudgetAsOfDate: string;
  historicalCapexExecutionPct: number;
}): AdvancedIntelligenceModelReady {
  const masterById = new Map(input.districts26Master.map((d) => [d.districtId, d]));
  const stateTotalGddpCr = input.districts26Gddp.reduce((s, d) => s + d.nominalGddpCr, 0);
  const stateAvgPerCapitaRs = 266995; // Official DES 2023-24 state average
  const indiaPerCapita2023_24Rs = 215935; // Official MoSPI / PRS 2023-24 benchmark

  const byGddpDesc = [...input.districts26Gddp].sort((a, b) => b.nominalGddpCr - a.nominalGddpCr);
  const byPciDesc = [...input.districts26Gddp].sort((a, b) => b.perCapitaGdpRs - a.perCapitaGdpRs);

  const gddpRankMap = new Map(byGddpDesc.map((d, idx) => [d.district26Id, idx + 1]));
  const pciRankMap = new Map(byPciDesc.map((d, idx) => [d.district26Id, idx + 1]));

  const top5Share = Number(
    ((byGddpDesc.slice(0, 5).reduce((s, d) => s + d.nominalGddpCr, 0) / stateTotalGddpCr) * 100).toFixed(2)
  );
  const bottom5Share = Number(
    ((byGddpDesc.slice(-5).reduce((s, d) => s + d.nominalGddpCr, 0) / stateTotalGddpCr) * 100).toFixed(2)
  );
  const pciMaxToMinRatio = Number(
    (byPciDesc[0].perCapitaGdpRs / byPciDesc[byPciDesc.length - 1].perCapitaGdpRs).toFixed(2)
  );
  const districtPciGini = computeGini(input.districts26Gddp.map((d) => d.perCapitaGdpRs));

  // Regional breakdown across 3 official AP macro-regions
  const regions: Array<'North Andhra' | 'Coastal Andhra' | 'Rayalaseema'> = [
    'North Andhra',
    'Coastal Andhra',
    'Rayalaseema',
  ];
  const regionalBreakdown: RegionalComparisonRow[] = regions.map((region) => {
    const rows = input.districts26Gddp.filter((d) => d.region === region);
    const totalGddp = rows.reduce((s, d) => s + d.nominalGddpCr, 0);
    const totalPopLakhs = rows.reduce((s, d) => s + d.impliedPopulationLakhs, 0);
    const totalArea = rows.reduce((s, d) => s + (d.geoAreaSqKm ?? 0), 0);
    const totalMandals = rows.reduce((s, d) => s + (masterById.get(d.district26Id)?.gazetteMandals2022 ?? 0), 0);
    const totalVillages = rows.reduce((s, d) => s + (masterById.get(d.district26Id)?.lgdVillagesCount ?? 0), 0);

    return {
      region,
      districtCount: rows.length,
      totalGddp2023_24Cr: totalGddp,
      stateGddpSharePct: Number(((totalGddp / stateTotalGddpCr) * 100).toFixed(2)),
      weightedPerCapitaRs: Math.round((totalGddp * 100) / Math.max(0.01, totalPopLakhs)),
      totalGeoAreaSqKm: Number(totalArea.toFixed(2)),
      economicDensityCrPerSqKm: Number((totalGddp / Math.max(1, totalArea)).toFixed(2)),
      totalMandals2022: totalMandals,
      totalLgdVillages: totalVillages,
    };
  });

  // Min-max bounds for strictly evidence-backed opportunity screening (verified metrics only)
  const gddpVals = input.districts26Gddp.map((d) => d.nominalGddpCr);
  const pciVals = input.districts26Gddp.map((d) => d.perCapitaGdpRs);
  const densVals = input.districts26Gddp.map((d) => Math.log10(Math.max(1, d.economicDensityCrPerSqKm ?? 1)));
  const villageDensVals = input.districts26Gddp.map((d) => {
    const area = d.geoAreaSqKm ?? 1;
    const v = masterById.get(d.district26Id)?.lgdVillagesCount ?? 0;
    return (v / area) * 100;
  });

  const minGddp = Math.min(...gddpVals);
  const maxGddp = Math.max(...gddpVals);
  const minPci = Math.min(...pciVals);
  const maxPci = Math.max(...pciVals);
  const minLogDens = Math.min(...densVals);
  const maxLogDens = Math.max(...densVals);
  const minVilDens = Math.min(...villageDensVals);
  const maxVilDens = Math.max(...villageDensVals);

  const prelimMatrix = input.districts26Gddp.map((d) => {
    const m = masterById.get(d.district26Id)!;
    const area = d.geoAreaSqKm ?? 1;
    const density = d.economicDensityCrPerSqKm ?? Number((d.nominalGddpCr / area).toFixed(2));
    const villagesPer100SqKm = Number(((m.lgdVillagesCount / area) * 100).toFixed(2));
    const pciGapRs = d.perCapitaGdpRs - stateAvgPerCapitaRs;
    const pciGapPct = Number(((pciGapRs / stateAvgPerCapitaRs) * 100).toFixed(2));
    const pciRatioVsIndia = Number((d.perCapitaGdpRs / indiaPerCapita2023_24Rs).toFixed(2));

    const pciPctOfState = (d.perCapitaGdpRs / stateAvgPerCapitaRs) * 100;
    const developmentTier: DistrictGapAndReadinessRow['developmentTier'] =
      pciPctOfState >= 120
        ? 'Frontrunner (>120% AP PCI)'
        : pciPctOfState >= 95
          ? 'Upper-Middle (95–120%)'
          : pciPctOfState >= 75
            ? 'Transition (75–95%)'
            : 'Catch-Up Priority (<75%)';

    // Strictly evidence-backed composite score: 35% DES GDDP scale + 35% DES PCI + 20% log spatial density + 10% administrative/settlement reach
    const score = Number(
      (
        0.35 * minMaxScore(d.nominalGddpCr, minGddp, maxGddp) +
        0.35 * minMaxScore(d.perCapitaGdpRs, minPci, maxPci) +
        0.2 * minMaxScore(Math.log10(Math.max(1, density)), minLogDens, maxLogDens) +
        0.1 * minMaxScore(villagesPer100SqKm, minVilDens, maxVilDens)
      ).toFixed(1)
    );

    return {
      district26Id: d.district26Id,
      district26Name: d.district26Name,
      lgdDistrictCode: d.lgdDistrictCode,
      region: d.region,
      nominalGddp2023_24Cr: d.nominalGddpCr,
      gddpRank: gddpRankMap.get(d.district26Id) ?? 0,
      perCapitaGdp2023_24Rs: d.perCapitaGdpRs,
      pciRank: pciRankMap.get(d.district26Id) ?? 0,
      pciGapVsStateAvgRs: pciGapRs,
      pciGapVsStateAvgPct: pciGapPct,
      pciRatioVsIndia2023_24: pciRatioVsIndia,
      geoAreaSqKm: area,
      economicDensityCrPerSqKm: density,
      lgdVillagesCount: m.lgdVillagesCount,
      villagesPer100SqKm,
      developmentTier,
      evidenceBasedOpportunityScore: score,
      evidenceBasedOpportunityRank: 0,
      pendingInputsNote:
        'Computed exclusively from verified DES 2023–24 GDDP/PCI, dissolved official GIS area, and LGD village/mandal counts. Pending official district ASI manufacturing, RBI CD ratio, and MoRTH road-density inputs.',
    };
  });

  const sortedByOpp = [...prelimMatrix].sort(
    (a, b) => b.evidenceBasedOpportunityScore - a.evidenceBasedOpportunityScore
  );
  const oppRankMap = new Map(sortedByOpp.map((d, idx) => [d.district26Id, idx + 1]));
  const districtGapAndOpportunityMatrix: DistrictGapAndReadinessRow[] = prelimMatrix
    .map((row) => ({
      ...row,
      evidenceBasedOpportunityRank: oppRankMap.get(row.district26Id) ?? 0,
    }))
    .sort((a, b) => a.evidenceBasedOpportunityRank - b.evidenceBasedOpportunityRank);

  // Livestock 13-district Location Quotient specialization (2019 DAHD exact counts)
  const totalCattle = input.livestock13.reduce((s, r) => s + r.cattle, 0);
  const totalBuffalo = input.livestock13.reduce((s, r) => s + r.buffalo, 0);
  const totalSheep = input.livestock13.reduce((s, r) => s + r.sheep, 0);
  const totalGoat = input.livestock13.reduce((s, r) => s + r.goat, 0);
  const grandTotalLiv = totalCattle + totalBuffalo + totalSheep + totalGoat;

  const stateCattleShare = totalCattle / grandTotalLiv;
  const stateBuffaloShare = totalBuffalo / grandTotalLiv;
  const stateSheepShare = totalSheep / grandTotalLiv;
  const stateGoatShare = totalGoat / grandTotalLiv;

  const livestock13DistrictSpecialization2019: LivestockSpecialization13Row[] = input.livestock13.map((r) => {
    const tot = r.totalMajorLivestock;
    const cattleLq = Number(((r.cattle / tot) / stateCattleShare).toFixed(2));
    const buffaloLq = Number(((r.buffalo / tot) / stateBuffaloShare).toFixed(2));
    const sheepLq = Number(((r.sheep / tot) / stateSheepShare).toFixed(2));
    const goatLq = Number(((r.goat / tot) / stateGoatShare).toFixed(2));

    const lqs: Array<[string, number]> = [
      ['Cattle Dairy Belt', cattleLq],
      ['Buffalo Dairy Belt', buffaloLq],
      ['Small-Ruminant Sheep Belt', sheepLq],
      ['Goat Pastoral Belt', goatLq],
    ];
    lqs.sort((a, b) => b[1] - a[1]);

    return {
      oldDistrict13LgdCode: r.oldDistrict13LgdCode,
      oldDistrict13Name: r.oldDistrict13Name,
      region: r.region,
      cattle2019: r.cattle,
      buffalo2019: r.buffalo,
      sheep2019: r.sheep,
      goat2019: r.goat,
      totalMajorLivestock2019: tot,
      stateSharePct: Number(((tot / grandTotalLiv) * 100).toFixed(2)),
      cattleLq,
      buffaloLq,
      sheepLq,
      goatLq,
      dominantSpeciesProfile: `${lqs[0][0]} (LQ ${lqs[0][1]})`,
    };
  });

  const s2007 = input.livestockStateSeries.find((s) => s.censusYear === 2007);
  const s2019 = input.livestockStateSeries.find((s) => s.censusYear === 2019);
  const livestockStateCagr2007to2019Pct = {
    cattleCagrPct: s2007 && s2019 ? computeCagrPct(s2007.cattleMillions, s2019.cattleMillions, 12) : 0,
    buffaloCagrPct: s2007 && s2019 ? computeCagrPct(s2007.buffaloMillions, s2019.buffaloMillions, 12) : 0,
    sheepCagrPct: s2007 && s2019 ? computeCagrPct(s2007.sheepMillions, s2019.sheepMillions, 12) : 0,
    goatCagrPct: s2007 && s2019 ? computeCagrPct(s2007.goatMillions, s2019.goatMillions, 12) : 0,
  };

  // Fiscal Sustainability Diagnostics (FRBM 3.5% norm)
  const ownTaxSummary = input.revenueHeads.find((r) => /State's Own Tax/i.test(r.head));
  const yearlyDiagnostics: FiscalSustainabilityMetrics[] = input.fiscalHeadline.map((fy) => {
    const frbmNorm = 3.5;
    const breach =
      fy.fiscalDeficitPctGsdp !== null ? Number((fy.fiscalDeficitPctGsdp - frbmNorm).toFixed(2)) : null;
    const capexShare =
      fy.capitalOutlayCr !== null && fy.netExpenditureCr
        ? Number(((fy.capitalOutlayCr / fy.netExpenditureCr) * 100).toFixed(2))
        : null;
    const intToRev =
      fy.interestPaymentCr !== null && fy.revenueReceiptsCr
        ? Number(((fy.interestPaymentCr / fy.revenueReceiptsCr) * 100).toFixed(2))
        : null;
    const penIntToRev =
      fy.interestPaymentCr !== null && fy.pensionCr !== null && fy.revenueReceiptsCr
        ? Number((((fy.interestPaymentCr + fy.pensionCr) / fy.revenueReceiptsCr) * 100).toFixed(2))
        : null;

    let ownTaxVal: number | null = null;
    if (ownTaxSummary) {
      if (fy.fiscalYear === '2022-23') ownTaxVal = ownTaxSummary.actuals2022_23Cr;
      else if (fy.fiscalYear === '2023-24') ownTaxVal = ownTaxSummary.re2023_24Cr;
      else if (fy.fiscalYear === '2024-25' && fy.estimateStage === 'Budget Estimates')
        ownTaxVal = ownTaxSummary.be2024_25Cr;
    }
    const ownTaxShare =
      ownTaxVal !== null && fy.revenueReceiptsCr
        ? Number(((ownTaxVal / fy.revenueReceiptsCr) * 100).toFixed(2))
        : null;
    const borrowShare =
      fy.borrowingsCr !== null && fy.netExpenditureCr
        ? Number(((fy.borrowingsCr / fy.netExpenditureCr) * 100).toFixed(2))
        : null;

    return {
      fiscalYear: fy.fiscalYear,
      estimateStage: fy.estimateStage,
      fiscalDeficitPctGsdp: fy.fiscalDeficitPctGsdp,
      frbmNormPct: frbmNorm,
      frbmBreachPctPoints: breach,
      revenueDeficitPctGsdp: fy.revenueDeficitPctGsdp,
      capexToNetExpenditurePct: capexShare,
      interestToRevenueReceiptsPct: intToRev,
      pensionAndInterestToRevenueReceiptsPct: penIntToRev,
      ownTaxToRevenueReceiptsPct: ownTaxShare,
      borrowingsToNetExpenditurePct: borrowShare,
    };
  });

  const netExp2425Be =
    input.fiscalHeadline.find(
      (f) => f.fiscalYear === '2024-25' && f.estimateStage === 'Budget Estimates'
    )?.netExpenditureCr ?? 269928;

  const topSectoralAllocations2024_25Be = [...input.sectoralAllocations]
    .sort((a, b) => b.be2024_25Cr - a.be2024_25Cr)
    .slice(0, 10)
    .map((s) => ({
      sector: s.sector,
      be2024_25Cr: s.be2024_25Cr,
      shareOfNetExpPct: Number(((s.be2024_25Cr / netExp2425Be) * 100).toFixed(2)),
    }));

  // District Forecast Scenarios (2023-24 -> 2030-31 -> Vision 2047) with explicit uncertainty bounds
  // Anchored to official DES 2023-24 district GDDP and official 2024-25 FAE real growth (9.24%) vs 2023-24 real growth (7.4%).
  const scenarioConfigs: Array<{
    scenario: 'Conservative' | 'Baseline' | 'Accelerated';
    stateRealCagrPct: number;
    band2031Pct: number;
    band2047Pct: number;
  }> = [
    { scenario: 'Conservative', stateRealCagrPct: 6.2, band2031Pct: 10, band2047Pct: 24 },
    { scenario: 'Baseline', stateRealCagrPct: 7.8, band2031Pct: 12, band2047Pct: 28 },
    { scenario: 'Accelerated', stateRealCagrPct: 10.2, band2031Pct: 15, band2047Pct: 35 },
  ];

  const yearsTo2031 = 7; // 2023-24 to 2030-31
  const yearsTo2047 = 23; // 2023-24 to 2046-47

  const stateVision2047Scenarios = scenarioConfigs.map((cfg) => {
    const g2031Cr = stateTotalGddpCr * Math.pow(1 + cfg.stateRealCagrPct / 100, yearsTo2031);
    const g2047Cr = stateTotalGddpCr * Math.pow(1 + cfg.stateRealCagrPct / 100, yearsTo2047);
    const low2047 = g2047Cr * (1 - cfg.band2047Pct / 100);
    const high2047 = g2047Cr * (1 + cfg.band2047Pct / 100);
    return {
      scenario: cfg.scenario,
      assumedRealCagrPct: cfg.stateRealCagrPct,
      state2030_31RealGsdpLakhCr: Number((g2031Cr / 100000).toFixed(2)),
      state2047RealGsdpLakhCr: Number((g2047Cr / 100000).toFixed(2)),
      state2047RangeLowLakhCr: Number((low2047 / 100000).toFixed(2)),
      state2047RangeHighLakhCr: Number((high2047 / 100000).toFixed(2)),
      uncertaintyBandPctAt2047: cfg.band2047Pct,
    };
  });

  const districtScenarios: DistrictForecastScenarioRow[] = [];
  for (const d of input.districts26Gddp) {
    // Modest convergence adjustment bounded strictly within [-0.4, +0.4] pp based on verified PCI ratio
    const pciRatio = d.perCapitaGdpRs / stateAvgPerCapitaRs;
    const structuralAdjustment = pciRatio >= 1.25 ? 0.35 : pciRatio < 0.75 ? -0.25 : 0.0;

    for (const cfg of scenarioConfigs) {
      const districtCagr = Number((cfg.stateRealCagrPct + structuralAdjustment).toFixed(2));
      const g2031 = Math.round(d.nominalGddpCr * Math.pow(1 + districtCagr / 100, yearsTo2031));
      const g2047 = Math.round(d.nominalGddpCr * Math.pow(1 + districtCagr / 100, yearsTo2047));
      // Assumed 0.55% annual population growth per Census/RGI demographic projection for AP
      const popFactor2047 = Math.pow(1.0055, yearsTo2047);
      const pci2047 = Math.round((g2047 * 100) / (d.impliedPopulationLakhs * popFactor2047));

      districtScenarios.push({
        district26Id: d.district26Id,
        district26Name: d.district26Name,
        region: d.region,
        base2023_24GddpCr: d.nominalGddpCr,
        base2023_24PciRs: d.perCapitaGdpRs,
        scenario: cfg.scenario,
        assumedRealCagrPct: districtCagr,
        projected2030_31GddpRealCr: g2031,
        projected2030_31RangeLowCr: Math.round(g2031 * (1 - cfg.band2031Pct / 100)),
        projected2030_31RangeHighCr: Math.round(g2031 * (1 + cfg.band2031Pct / 100)),
        projected2047GddpRealCr: g2047,
        projected2047RangeLowCr: Math.round(g2047 * (1 - cfg.band2047Pct / 100)),
        projected2047RangeHighCr: Math.round(g2047 * (1 + cfg.band2047Pct / 100)),
        projected2047RealPciRs: pci2047,
        uncertaintyDisclosure: `Illustrative scenario projection in constant FY 2023–24 prices (±${cfg.band2031Pct}% by 2030–31; ±${cfg.band2047Pct}% by 2046–47). Multi-year post-2022 official DES district GDDP time series (<3 years available) is insufficient for econometric VAR/ARIMA calibration.`,
      });
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    methodologyGuardrail:
      'All descriptive statistics in this Chapter 6 model-ready output are derived strictly from verified official DES 2023–24 GDDP, DAHD 2007/2012/2019 Livestock Census, PRS/AP Finance 2022–26 Budget documents, official LGD directories, and dissolved EPSG:4326 boundaries. Unavailable district-level series are explicitly excluded rather than fabricated.',
    economicComparison2023_24: {
      stateTotalGddpCr,
      stateAvgPerCapitaRs,
      indiaPerCapita2023_24Rs,
      top5DistrictSharePct: top5Share,
      bottom5DistrictSharePct: bottom5Share,
      pciMaxToMinRatio,
      districtPciGini,
      regionalBreakdown,
    },
    districtGapAndOpportunityMatrix,
    sectoralSpecialization: {
      stateVerified2024_25Fae: {
        agricultureSharePct: 35.29,
        industrySharePct: 23.18,
        servicesSharePct: 41.53,
        agricultureRealGrowthPct: 10.7,
        industryRealGrowthPct: 6.58,
        servicesRealGrowthPct: 8.53,
      },
      districtLevelSectoralGvaStatus: 'PENDING_OFFICIAL_DES_EXCEL_TABLES',
      livestock13DistrictSpecialization2019,
      livestockStateCagr2007to2019Pct,
    },
    fiscalSustainability: {
      yearlyDiagnostics,
      cagOffBudgetBorrowingsCr: input.cagOffBudgetBorrowingsCr,
      cagOffBudgetAsOfDate: input.cagOffBudgetAsOfDate,
      historicalCapexExecutionPct: input.historicalCapexExecutionPct,
      topSectoralAllocations2024_25Be,
      districtFiscalStatus: 'UNAVAILABLE_PENDING_CFMS_EXPORTS',
    },
    forecastScenarios2031AndVision2047: {
      stateBaseline2023_24Cr: stateTotalGddpCr,
      stateVision2047Scenarios,
      districtScenarios,
      forecastLimitations: [
        'Official post-April-2022 26-district GDDP exists for fewer than 3 annual cycles; therefore scenarios represent transparent compound-growth pathways rather than econometrically estimated time-series forecasts.',
        '2047 Vision trajectories are expressed in constant FY 2023–24 INR terms and carry wide structural uncertainty (±24% to ±35%) sensitive to monsoon shocks, fiscal deficit consolidation, Polavaram completion, and industrial corridor capital execution.',
        'District-level fiscal multipliers and credit elasticity cannot be calibrated until audited CFMS district disbursements and RBI BSR credit tables are ingested.',
      ],
    },
  };
}
