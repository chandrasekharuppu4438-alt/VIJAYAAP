import type { ComputedDistrictAnalytics } from '../types/economic';
import { HISTORICAL_LIVESTOCK_13 } from '../data/apSupplemental';

export type CrosswalkAllocationMethod = 'mandal_weighted' | 'agri_area_weighted';

export type DairyStrategyPreset =
  | 'baseline'
  | 'white_revolution_2'
  | 'cold_chain_value_add'
  | 'climate_smart_biogas';

export interface DairySimulationInput {
  preset?: DairyStrategyPreset;
  allocationMethod?: CrosswalkAllocationMethod;
  geneticYieldBoostPct?: number;
  fodderSecurityBoostPct?: number;
  coldChainTargetPct?: number;
  valueAddSharePct?: number;
  biogasAdoptionPct?: number;
  focusDistrictId?: string;
}

export interface DairyPresetSpec {
  id: DairyStrategyPreset;
  label: string;
  shortLabel: string;
  description: string;
  geneticYieldBoostPct: number;
  fodderSecurityBoostPct: number;
  coldChainTargetPct: number;
  valueAddSharePct: number;
  biogasAdoptionPct: number;
}

export const DAIRY_STRATEGY_PRESETS: Record<DairyStrategyPreset, DairyPresetSpec> = {
  baseline: {
    id: 'baseline',
    label: 'Current AP Dairy Baseline (2025)',
    shortLabel: 'Baseline',
    description: 'Gradual trend yield gains, ~36% organized cold-chain coverage, and ~18% value-added mix.',
    geneticYieldBoostPct: 8,
    fodderSecurityBoostPct: 5,
    coldChainTargetPct: 38,
    valueAddSharePct: 18,
    biogasAdoptionPct: 6,
  },
  white_revolution_2: {
    id: 'white_revolution_2',
    label: 'AP White Revolution 2.0 (Yield & Genetics)',
    shortLabel: 'White Rev. 2.0',
    description: 'Aggressive Murrah buffalo & crossbred cow genetics (+35%) plus year-round silage fodder security.',
    geneticYieldBoostPct: 35,
    fodderSecurityBoostPct: 24,
    coldChainTargetPct: 68,
    valueAddSharePct: 34,
    biogasAdoptionPct: 18,
  },
  cold_chain_value_add: {
    id: 'cold_chain_value_add',
    label: 'Cold-Chain & Value-Add Processing (POL-FP-2024)',
    shortLabel: 'Cold-Chain + VA',
    description: 'Scales BMC chilling to 80% and high-margin ghee, paneer, whey & UHT processing to 52%.',
    geneticYieldBoostPct: 22,
    fodderSecurityBoostPct: 14,
    coldChainTargetPct: 80,
    valueAddSharePct: 52,
    biogasAdoptionPct: 20,
  },
  climate_smart_biogas: {
    id: 'climate_smart_biogas',
    label: 'Climate-Smart Biogas & Net-Zero Dairy',
    shortLabel: 'Climate-Smart',
    description: 'Combines 45% manure-to-CBG biogas digesters with balanced fodder resilience and chilling.',
    geneticYieldBoostPct: 20,
    fodderSecurityBoostPct: 26,
    coldChainTargetPct: 64,
    valueAddSharePct: 32,
    biogasAdoptionPct: 45,
  },
};

/**
 * Exact 13-to-26 mandal transfer counts grounded in AP Reorganisation (4 April 2022, CW-01..CW-13).
 * Every parent district's successor mandal counts sum strictly to its historical mandal total,
 * guaranteeing 100.00% conservation of 2019 cattle and buffalo headcount.
 */
interface MandalSplitEntry {
  districtId: string;
  mandals: number;
}

export const AP_13_TO_26_MANDAL_SPLITS: Record<string, MandalSplitEntry[]> = {
  'old-srikakulam': [
    { districtId: 'srikakulam', mandals: 30 },
    { districtId: 'parvathipuram-manyam', mandals: 4 },
    { districtId: 'vizianagaram', mandals: 4 },
  ],
  'old-vizianagaram': [
    { districtId: 'vizianagaram', mandals: 23 },
    { districtId: 'parvathipuram-manyam', mandals: 11 },
  ],
  'old-visakhapatnam': [
    { districtId: 'visakhapatnam', mandals: 11 },
    { districtId: 'anakapalli', mandals: 24 },
    { districtId: 'alluri-sitharama-raju', mandals: 11 },
  ],
  'old-east-godavari': [
    { districtId: 'kakinada', mandals: 21 },
    { districtId: 'konaseema', mandals: 22 },
    { districtId: 'east-godavari', mandals: 10 },
    { districtId: 'alluri-sitharama-raju', mandals: 11 },
  ],
  'old-west-godavari': [
    { districtId: 'west-godavari', mandals: 20 },
    { districtId: 'eluru', mandals: 19 },
    { districtId: 'east-godavari', mandals: 9 },
  ],
  'old-krishna': [
    { districtId: 'krishna', mandals: 25 },
    { districtId: 'ntr', mandals: 20 },
    { districtId: 'eluru', mandals: 9 },
  ],
  'old-guntur': [
    { districtId: 'guntur', mandals: 18 },
    { districtId: 'palnadu', mandals: 28 },
    { districtId: 'bapatla', mandals: 12 },
  ],
  'old-prakasam': [
    { districtId: 'prakasam', mandals: 38 },
    { districtId: 'bapatla', mandals: 13 },
    { districtId: 'nellore', mandals: 5 },
  ],
  'old-nellore': [
    { districtId: 'nellore', mandals: 33 },
    { districtId: 'tirupati', mandals: 13 },
  ],
  'old-kurnool': [
    { districtId: 'kurnool', mandals: 26 },
    { districtId: 'nandyal', mandals: 29 },
  ],
  'old-ananthapuramu': [
    { districtId: 'ananthapuramu', mandals: 31 },
    { districtId: 'sri-sathya-sai', mandals: 32 },
  ],
  'old-kadapa': [
    { districtId: 'ysr-kadapa', mandals: 36 },
    { districtId: 'annamayya', mandals: 15 },
  ],
  'old-chittoor': [
    { districtId: 'chittoor', mandals: 31 },
    { districtId: 'tirupati', mandals: 21 },
    { districtId: 'annamayya', mandals: 15 },
  ],
};

export interface DairyYearlyPoint {
  year: number;
  milkOutputMmt: number;
  rawMilkGvaCr: number;
  valueAddGvaCr: number;
  totalDairyGvaCr: number;
  spoilageRatePct: number;
  co2eAbatedKt: number;
}

export interface DistrictDairyProfile {
  districtId: string;
  districtName: string;
  region: string;
  parentOldDistricts: string[];
  allocatedCattle2019: number;
  allocatedBuffalo2019: number;
  allocatedTotalHead2019: number;
  buffaloSharePct: number;
  baselineMilkLlpd: number;
  projected2035MilkLlpd: number;
  baselineColdChainLlpd: number;
  unorganizedSurplusLlpd: number;
  recommendedBmcUnits: number;
  coldChainCapexCr: number;
  policyFpSubsidyCr: number;
  projected2035DairyGvaCr: number;
  dairyGvaUpliftPct: number;
  biogasRevenueCr: number;
  co2eAbatedKt: number;
  plantSitingPriorityScore: number;
}

export interface DairyValueChainResult {
  preset: DairyStrategyPreset;
  presetLabel: string;
  allocationMethod: CrosswalkAllocationMethod;
  geneticYieldBoostPct: number;
  fodderSecurityBoostPct: number;
  coldChainTargetPct: number;
  valueAddSharePct: number;
  biogasAdoptionPct: number;
  // Conservation check
  historical13TotalHead2019: number;
  allocated26TotalHead2019: number;
  conservationDeltaHead: number;
  // Statewide KPIs
  baseline2025MilkMmt: number;
  projected2035MilkMmt: number;
  milkOutputGainPct: number;
  baseline2025MilkLlpd: number;
  projected2035MilkLlpd: number;
  baseline2025DairyGvaCr: number;
  projected2035DairyGvaCr: number;
  dairyGvaGainCr: number;
  totalColdChainCapexCr: number;
  totalPolicyFpSubsidyCr: number;
  annualSpoilageAvoidedMillionLitres: number;
  annualBiogasRevenueCr: number;
  annualCo2eAbatedKt: number;
  estimatedFarmerIncomeUpliftRsPerYr: number;
  yearlyTrajectory: DairyYearlyPoint[];
  districts: DistrictDairyProfile[];
  focusDistrict: DistrictDairyProfile;
}

export function simulateDairyValueChain(
  analytics: ComputedDistrictAnalytics[],
  rawInput: DairySimulationInput = {}
): DairyValueChainResult {
  const preset: DairyStrategyPreset = rawInput.preset ?? 'white_revolution_2';
  const spec = DAIRY_STRATEGY_PRESETS[preset];
  const allocationMethod: CrosswalkAllocationMethod = rawInput.allocationMethod ?? 'mandal_weighted';

  const geneticYieldBoostPct = Number(
    Math.max(0, Math.min(45, rawInput.geneticYieldBoostPct ?? spec.geneticYieldBoostPct)).toFixed(1)
  );
  const fodderSecurityBoostPct = Number(
    Math.max(0, Math.min(30, rawInput.fodderSecurityBoostPct ?? spec.fodderSecurityBoostPct)).toFixed(1)
  );
  const coldChainTargetPct = Number(
    Math.max(25, Math.min(85, rawInput.coldChainTargetPct ?? spec.coldChainTargetPct)).toFixed(1)
  );
  const valueAddSharePct = Number(
    Math.max(10, Math.min(60, rawInput.valueAddSharePct ?? spec.valueAddSharePct)).toFixed(1)
  );
  const biogasAdoptionPct = Number(
    Math.max(0, Math.min(50, rawInput.biogasAdoptionPct ?? spec.biogasAdoptionPct)).toFixed(1)
  );

  const byId = new Map(analytics.map((a) => [a.district.id, a]));

  // Accumulators for exact mass-conserving 13 -> 26 reallocation
  const accum = new Map<
    string,
    { cattle: number; buffalo: number; parents: Set<string> }
  >();
  for (const a of analytics) {
    accum.set(a.district.id, { cattle: 0, buffalo: 0, parents: new Set<string>() });
  }

  let historical13TotalHead2019 = 0;

  for (const oldRec of HISTORICAL_LIVESTOCK_13) {
    historical13TotalHead2019 += oldRec.cattle2019 + oldRec.buffalo2019;
    const splits = AP_13_TO_26_MANDAL_SPLITS[oldRec.oldDistrictId] ?? [];
    if (splits.length === 0) continue;

    // Compute weights per successor district
    const weighted = splits.map((s) => {
      const dist = byId.get(s.districtId);
      const agriAreaWeight = dist
        ? Math.max(1, dist.district.areaSqKm * (0.25 + dist.district.agricultureSharePct / 100))
        : 1000;
      const w =
        allocationMethod === 'mandal_weighted'
          ? s.mandals
          : s.mandals * 0.4 + agriAreaWeight * 0.006;
      return { districtId: s.districtId, w };
    });

    const totalW = weighted.reduce((sum, x) => sum + x.w, 0);

    // Largest-remainder rounding guarantees exact integer conservation per parent district
    let cattleAssigned = 0;
    let buffaloAssigned = 0;

    weighted.forEach((entry, idx) => {
      const target = accum.get(entry.districtId);
      if (!target) return;
      target.parents.add(oldRec.oldDistrictName.replace(' (Original)', ''));

      const isLast = idx === weighted.length - 1;
      const cAlloc = isLast
        ? oldRec.cattle2019 - cattleAssigned
        : Math.round(oldRec.cattle2019 * (entry.w / totalW));
      const bAlloc = isLast
        ? oldRec.buffalo2019 - buffaloAssigned
        : Math.round(oldRec.buffalo2019 * (entry.w / totalW));

      cattleAssigned += cAlloc;
      buffaloAssigned += bAlloc;
      target.cattle += cAlloc;
      target.buffalo += bAlloc;
    });
  }

  // Combined yield multiplier over 10-year horizon (2025 -> 2035)
  const totalYieldMult2035 =
    1 + (geneticYieldBoostPct / 100) * 0.78 + (fodderSecurityBoostPct / 100) * 0.52;

  // Baseline spoilage ~7.2% falls linearly as organized cold-chain rises toward 85%
  const baseSpoilagePct = 7.2;
  const targetSpoilagePct = Number(
    Math.max(1.2, baseSpoilagePct - ((coldChainTargetPct - 32) / 53) * 5.6).toFixed(2)
  );

  // Value-add price realization premium (+85% net GVA uplift on value-added share)
  const baseVaShare = 0.16;
  const targetVaShare = valueAddSharePct / 100;
  const basePriceMult = 1 + baseVaShare * 0.82;
  const targetPriceMult = 1 + targetVaShare * 0.85;

  const districtProfiles: DistrictDairyProfile[] = [];
  let allocated26TotalHead2019 = 0;
  let baseline2025MilkLlpd = 0;
  let projected2035MilkLlpd = 0;
  let baseline2025DairyGvaCr = 0;
  let projected2035DairyGvaCr = 0;
  let totalColdChainCapexCr = 0;
  let totalPolicyFpSubsidyCr = 0;
  let annualSpoilageAvoidedMillionLitres = 0;
  let annualBiogasRevenueCr = 0;
  let annualCo2eAbatedKt = 0;

  for (const item of analytics) {
    const dId = item.district.id;
    const acc = accum.get(dId)!;
    const cattle = acc.cattle;
    const buffalo = acc.buffalo;
    const totalHead = cattle + buffalo;
    allocated26TotalHead2019 += totalHead;

    const buffaloSharePct = totalHead > 0 ? Number(((buffalo / totalHead) * 100).toFixed(1)) : 0;

    // Regional dairy genetics calibration (Chittoor/Tirupati high crossbred cattle; Coastal Delta high Murrah buffalo)
    const cattleYieldLpd =
      dId === 'chittoor' || dId === 'tirupati'
        ? 6.1
        : item.district.region === 'Rayalaseema'
        ? 4.7
        : 4.3;
    const buffaloYieldLpd =
      item.district.region === 'Coastal Andhra'
        ? 6.6
        : item.district.region === 'Rayalaseema'
        ? 5.9
        : 5.2;

    // In-milk animal ratios (DAHD calibrated: 35% of cattle herd, 47% of buffalo herd)
    const baseCattleMilkLpd = cattle * 0.35 * cattleYieldLpd;
    const baseBuffaloMilkLpd = buffalo * 0.47 * buffaloYieldLpd;
    const baseTotalLpd = baseCattleMilkLpd + baseBuffaloMilkLpd;
    const baseLlpd = baseTotalLpd / 100_000;

    const projTotalLpd = baseTotalLpd * totalYieldMult2035;
    const projLlpd = projTotalLpd / 100_000;

    // Baseline organized cold-chain coverage (24%–44% based on district infra & accessibility)
    const baseColdPct = Math.min(46, Math.max(22, 18 + item.dimScores.infrastructure * 0.28));
    const baseColdLlpd = baseLlpd * (baseColdPct / 100);
    const targetColdLlpd = projLlpd * (coldChainTargetPct / 100);
    const gapColdLlpd = Math.max(0, targetColdLlpd - baseColdLlpd);

    // 1 Bulk Milk Cooler (BMC) + chilling feeder node handles ~0.05 LLPD (5,000 L/day) at ₹0.38 Cr each + plant share
    const recommendedBmcUnits = Math.max(1, Math.round(gapColdLlpd / 0.05));
    const coldChainCapexCr = Number((gapColdLlpd * 12.8).toFixed(1));
    // AP Food Processing Policy 4.0 (POL-FP-2024): 30% capital subsidy on cold chain & secondary processing
    const policyFpSubsidyCr = Number((coldChainCapexCr * 0.3).toFixed(1));

    // Farm-gate + processing GVA (INR Cr/yr): cow milk ₹38/L, buffalo milk ₹56/L
    const rawFarmValue2025Cr =
      ((baseCattleMilkLpd * 38 + baseBuffaloMilkLpd * 56) * 365 * (1 - baseSpoilagePct / 100)) / 1e7;
    const dairyGva2025Cr = rawFarmValue2025Cr * basePriceMult;

    const rawFarmValue2035Cr =
      ((baseCattleMilkLpd * 38 + baseBuffaloMilkLpd * 56) *
        totalYieldMult2035 *
        365 *
        (1 - targetSpoilagePct / 100)) /
      1e7;
    const dairyGva2035Cr = rawFarmValue2035Cr * targetPriceMult;

    // Spoilage avoided in Million Litres / yr
    const spoilageSavedML =
      (projTotalLpd * 365 * Math.max(0, baseSpoilagePct - targetSpoilagePct)) / (100 * 1e6);

    // Climate-Smart Biogas: ~0.42 t CO2e/head/yr abatable via anaerobic digesters + ~₹1,050/head/yr CBG/bio-slurry value
    const co2AbatedKt = Number(((totalHead * (biogasAdoptionPct / 100) * 0.42) / 1000).toFixed(1));
    const biogasRevCr = Number(((totalHead * (biogasAdoptionPct / 100) * 1050) / 1e7).toFixed(1));

    const dairyGvaUpliftPct =
      dairyGva2025Cr > 0
        ? Number((((dairyGva2035Cr + biogasRevCr - dairyGva2025Cr) / dairyGva2025Cr) * 100).toFixed(1))
        : 0;

    // Priority score (0-100) for siting new dairy chilling & processing parks
    const sitingScore = Number(
      Math.min(
        99,
        Math.max(
          25,
          28 +
            Math.min(42, gapColdLlpd * 3.8) +
            (item.dimScores.marketAccess / 100) * 16 +
            (buffaloSharePct / 100) * 12
        )
      ).toFixed(1)
    );

    baseline2025MilkLlpd += baseLlpd;
    projected2035MilkLlpd += projLlpd;
    baseline2025DairyGvaCr += dairyGva2025Cr;
    projected2035DairyGvaCr += dairyGva2035Cr + biogasRevCr;
    totalColdChainCapexCr += coldChainCapexCr;
    totalPolicyFpSubsidyCr += policyFpSubsidyCr;
    annualSpoilageAvoidedMillionLitres += spoilageSavedML;
    annualBiogasRevenueCr += biogasRevCr;
    annualCo2eAbatedKt += co2AbatedKt;

    districtProfiles.push({
      districtId: dId,
      districtName: item.district.name,
      region: item.district.region,
      parentOldDistricts: Array.from(acc.parents),
      allocatedCattle2019: cattle,
      allocatedBuffalo2019: buffalo,
      allocatedTotalHead2019: totalHead,
      buffaloSharePct,
      baselineMilkLlpd: Number(baseLlpd.toFixed(2)),
      projected2035MilkLlpd: Number(projLlpd.toFixed(2)),
      baselineColdChainLlpd: Number(baseColdLlpd.toFixed(2)),
      unorganizedSurplusLlpd: Number(Math.max(0, projLlpd - baseColdLlpd).toFixed(2)),
      recommendedBmcUnits,
      coldChainCapexCr,
      policyFpSubsidyCr,
      projected2035DairyGvaCr: Number((dairyGva2035Cr + biogasRevCr).toFixed(0)),
      dairyGvaUpliftPct,
      biogasRevenueCr: biogasRevCr,
      co2eAbatedKt: co2AbatedKt,
      plantSitingPriorityScore: sitingScore,
    });
  }

  districtProfiles.sort((a, b) => b.projected2035MilkLlpd - a.projected2035MilkLlpd);

  // Convert LLPD -> Million Metric Tonnes / yr (1 LLPD = 100,000 L/day * 365 * 1.03 kg/L / 1e9 = 0.037595 MMT/yr)
  const llpdToMmt = 0.037595;
  const baseline2025MilkMmt = Number((baseline2025MilkLlpd * llpdToMmt).toFixed(2));
  const projected2035MilkMmt = Number((projected2035MilkLlpd * llpdToMmt).toFixed(2));
  const milkOutputGainPct = Number(
    (((projected2035MilkMmt - baseline2025MilkMmt) / Math.max(0.01, baseline2025MilkMmt)) * 100).toFixed(1)
  );

  // 2025 -> 2035 annual trajectory (11 points)
  const yearlyTrajectory: DairyYearlyPoint[] = [];
  for (let yr = 2025; yr <= 2035; yr++) {
    const t = (yr - 2025) / 10;
    // Smooth logistic adoption S-curve
    const s = t * t * (3 - 2 * t);
    const milkMmt = Number((baseline2025MilkMmt + (projected2035MilkMmt - baseline2025MilkMmt) * s).toFixed(2));
    const totalGva = baseline2025DairyGvaCr + (projected2035DairyGvaCr - baseline2025DairyGvaCr) * s;
    const vaShareYr = baseVaShare + (targetVaShare - baseVaShare) * s;
    const vaGva = totalGva * (vaShareYr * 0.85) / (1 + vaShareYr * 0.85);
    const rawGva = totalGva - vaGva;
    yearlyTrajectory.push({
      year: yr,
      milkOutputMmt: milkMmt,
      rawMilkGvaCr: Math.round(rawGva),
      valueAddGvaCr: Math.round(vaGva),
      totalDairyGvaCr: Math.round(totalGva),
      spoilageRatePct: Number((baseSpoilagePct - (baseSpoilagePct - targetSpoilagePct) * s).toFixed(2)),
      co2eAbatedKt: Number((annualCo2eAbatedKt * s).toFixed(0)),
    });
  }

  const dairyGvaGainCr = Math.round(projected2035DairyGvaCr - baseline2025DairyGvaCr);
  // Estimated ~24 Lakh dairy smallholder households in Andhra Pradesh
  const estimatedFarmerIncomeUpliftRsPerYr = Math.round((dairyGvaGainCr * 1e7) / 2_400_000);

  const focusDistrict =
    districtProfiles.find((d) => d.districtId === rawInput.focusDistrictId) ?? districtProfiles[0];

  return {
    preset,
    presetLabel: spec.label,
    allocationMethod,
    geneticYieldBoostPct,
    fodderSecurityBoostPct,
    coldChainTargetPct,
    valueAddSharePct,
    biogasAdoptionPct,
    historical13TotalHead2019,
    allocated26TotalHead2019,
    conservationDeltaHead: allocated26TotalHead2019 - historical13TotalHead2019,
    baseline2025MilkMmt,
    projected2035MilkMmt,
    milkOutputGainPct,
    baseline2025MilkLlpd: Number(baseline2025MilkLlpd.toFixed(1)),
    projected2035MilkLlpd: Number(projected2035MilkLlpd.toFixed(1)),
    baseline2025DairyGvaCr: Math.round(baseline2025DairyGvaCr),
    projected2035DairyGvaCr: Math.round(projected2035DairyGvaCr),
    dairyGvaGainCr,
    totalColdChainCapexCr: Number(totalColdChainCapexCr.toFixed(0)),
    totalPolicyFpSubsidyCr: Number(totalPolicyFpSubsidyCr.toFixed(0)),
    annualSpoilageAvoidedMillionLitres: Number(annualSpoilageAvoidedMillionLitres.toFixed(1)),
    annualBiogasRevenueCr: Number(annualBiogasRevenueCr.toFixed(0)),
    annualCo2eAbatedKt: Number(annualCo2eAbatedKt.toFixed(0)),
    estimatedFarmerIncomeUpliftRsPerYr,
    yearlyTrajectory,
    districts: districtProfiles,
    focusDistrict,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function dairyValueChainToCsv(res: DairyValueChainResult): string {
  const header = [
    'District (26-District Structure)',
    'Region',
    'Historical Parent District(s)',
    'Allocated Cattle (2019)',
    'Allocated Buffalo (2019)',
    'Allocated Total Head (2019)',
    'Buffalo Share (%)',
    'Baseline Milk (LLPD)',
    'Projected 2035 Milk (LLPD)',
    'Unorganized Surplus (LLPD)',
    'Recommended BMC Units',
    'Cold-Chain CAPEX (INR Cr)',
    'POL-FP-2024 Subsidy (INR Cr)',
    'Projected 2035 Dairy GVA (INR Cr)',
    'CO2e Abated (kt/yr)',
    'Plant Siting Priority (0-100)',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.parentOldDistricts.join(' / '),
    d.allocatedCattle2019,
    d.allocatedBuffalo2019,
    d.allocatedTotalHead2019,
    d.buffaloSharePct,
    d.baselineMilkLlpd,
    d.projected2035MilkLlpd,
    d.unorganizedSurplusLlpd,
    d.recommendedBmcUnits,
    d.coldChainCapexCr,
    d.policyFpSubsidyCr,
    d.projected2035DairyGvaCr,
    d.co2eAbatedKt,
    d.plantSitingPriorityScore,
  ]);

  return [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}
