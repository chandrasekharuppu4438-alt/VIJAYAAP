import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';

export type ShockPresetId =
  | 'bay_cyclone'
  | 'rayalaseema_drought'
  | 'export_freight_shock'
  | 'input_inflation_spike'
  | 'custom';

export interface MacroShockInput {
  preset: ShockPresetId;
  /** Direct % shock to Agriculture & allied GVA (0 to 35%) */
  agriShockPct: number;
  /** Direct % shock to Industry & MSME GVA (0 to 35%) */
  industryShockPct: number;
  /** Direct % shock to Services & Logistics GVA (0 to 35%) */
  servicesShockPct: number;
  /** Geographic focus multiplier */
  targetRegion: 'All' | RegionName;
  /** Spatial network contagion parameter rho in [0, 0.45] across district adjacency graph */
  spatialContagionRho: number;
}

export interface ShockPresetMeta {
  id: ShockPresetId;
  label: string;
  description: string;
  defaults: Omit<MacroShockInput, 'preset'>;
}

export const SHOCK_PRESETS: ShockPresetMeta[] = [
  {
    id: 'bay_cyclone',
    label: 'Bay of Bengal Cyclone',
    description:
      'Severe coastal landfall disrupting ports, aquaculture, kharif crops, and logistics corridors along Coastal & North Andhra.',
    defaults: {
      agriShockPct: 16,
      industryShockPct: 9,
      servicesShockPct: 7,
      targetRegion: 'Coastal Andhra',
      spatialContagionRho: 0.28,
    },
  },
  {
    id: 'rayalaseema_drought',
    label: 'Rayalaseema Monsoon Deficit',
    description:
      'Prolonged southwest monsoon shortfall hitting rain-fed agriculture and rural demand across arid Rayalaseema districts.',
    defaults: {
      agriShockPct: 22,
      industryShockPct: 4,
      servicesShockPct: 5,
      targetRegion: 'Rayalaseema',
      spatialContagionRho: 0.22,
    },
  },
  {
    id: 'export_freight_shock',
    label: 'Global Trade & Freight Shock',
    description:
      'Sharp maritime freight spike and export tariff compression affecting SEZs, ports, pharma, marine exports, and industrial corridors.',
    defaults: {
      agriShockPct: 5,
      industryShockPct: 15,
      servicesShockPct: 11,
      targetRegion: 'All',
      spatialContagionRho: 0.32,
    },
  },
  {
    id: 'input_inflation_spike',
    label: 'Energy & Input Inflation',
    description:
      'Elevated power, fuel, and fertilizer costs squeezing MSME manufacturing margins and agricultural input costs statewide.',
    defaults: {
      agriShockPct: 10,
      industryShockPct: 14,
      servicesShockPct: 6,
      targetRegion: 'All',
      spatialContagionRho: 0.24,
    },
  },
];

export interface DistrictStressResult {
  districtId: string;
  districtName: string;
  region: RegionName;
  devClass: string;
  baselineGddpCr: number;
  baselinePciRs: number;
  directLossCr: number;
  spilloverLossCr: number;
  totalLossCr: number;
  totalLossPct: number;
  pciDrawdownRs: number;
  resilienceScore: number;
  severityTier: 'Severe' | 'Elevated' | 'Moderate' | 'Contained';
  recoveryMonths: number;
  reliefNeedCr: number;
}

export interface RegionalStressSummary {
  region: RegionName;
  districtCount: number;
  baselineGddpCr: number;
  directLossCr: number;
  spilloverLossCr: number;
  totalLossCr: number;
  totalLossPct: number;
  reliefNeedCr: number;
}

export interface MacroStressTestResult {
  preset: ShockPresetId;
  params: MacroShockInput;
  stateBaselineGddpCr: number;
  totalDirectLossCr: number;
  totalSpilloverLossCr: number;
  totalGddpAtRiskCr: number;
  stateGddpLossPct: number;
  spilloverSharePct: number;
  totalReliefPackageCr: number;
  avgRecoveryMonths: number;
  severeDistrictCount: number;
  districts: DistrictStressResult[];
  regionalSummary: RegionalStressSummary[];
}

export function resolveShockParams(input: Partial<MacroShockInput>): MacroShockInput {
  const preset = input.preset ?? 'bay_cyclone';
  const presetDef = SHOCK_PRESETS.find((p) => p.id === preset)?.defaults ?? SHOCK_PRESETS[0].defaults;

  const clampPct = (v: number | undefined, fallback: number) =>
    Number(Math.max(0, Math.min(35, Number.isFinite(v) ? (v as number) : fallback)).toFixed(1));

  const rho = Number(
    Math.max(
      0,
      Math.min(
        0.45,
        Number.isFinite(input.spatialContagionRho)
          ? (input.spatialContagionRho as number)
          : presetDef.spatialContagionRho
      )
    ).toFixed(2)
  );

  return {
    preset,
    agriShockPct: preset === 'custom' ? clampPct(input.agriShockPct, 12) : clampPct(input.agriShockPct, presetDef.agriShockPct),
    industryShockPct:
      preset === 'custom'
        ? clampPct(input.industryShockPct, 10)
        : clampPct(input.industryShockPct, presetDef.industryShockPct),
    servicesShockPct:
      preset === 'custom'
        ? clampPct(input.servicesShockPct, 7)
        : clampPct(input.servicesShockPct, presetDef.servicesShockPct),
    targetRegion: input.targetRegion ?? presetDef.targetRegion,
    spatialContagionRho: rho,
  };
}

/**
 * Spatial Leontief-Contagion Macro Stress Engine:
 * 1. Computes resilience-buffered direct sectoral GDDP loss per district.
 * 2. Propagates 2-hop supply-chain & demand contagion over the row-normalized 26-district adjacency matrix W:
 *    spillover_pct = (rho * W + rho^2 * W^2) * direct_loss_pct
 */
export function runMacroShockStressTest(
  analytics: ComputedDistrictAnalytics[],
  rawInput: Partial<MacroShockInput>
): MacroStressTestResult {
  const params = resolveShockParams(rawInput);
  const n = analytics.length;
  const idxById = new Map<string, number>();
  analytics.forEach((a, idx) => idxById.set(a.district.id, idx));

  // Step 1: Direct sectoral shock buffered by district resilience indicators
  const resilienceScores: number[] = [];
  const directLossPct: number[] = [];
  const directLossCr: number[] = [];

  for (let i = 0; i < n; i++) {
    const a = analytics[i];
    const d = a.district;

    // Resilience buffer (0-100): irrigation, diversification, infra readiness, low rainfall risk
    const resilience = Number(
      Math.max(
        15,
        Math.min(
          95,
          d.irrigationCoveragePct * 0.28 +
            a.diversificationScore * 0.26 +
            d.powerWaterReadiness * 0.22 +
            (100 - d.rainfallVariabilityRisk) * 0.24
        )
      ).toFixed(1)
    );
    resilienceScores.push(resilience);

    // Regional epicenter exposure factor: targeted region receives 1.0x; adjacent regions receive 0.32x direct exposure
    const regionExposure =
      params.targetRegion === 'All'
        ? 1.0
        : d.region === params.targetRegion
        ? 1.0
        : params.preset === 'bay_cyclone' && d.region === 'North Andhra'
        ? 0.72
        : 0.28;

    // Sector-specific vulnerability modifiers
    const agriVuln =
      (1 - (d.irrigationCoveragePct / 100) * 0.35) * (0.82 + (d.rainfallVariabilityRisk / 100) * 0.36);
    const indVuln =
      params.preset === 'export_freight_shock'
        ? 0.75 + (d.portRailAccessScore / 100) * 0.45
        : 0.72 + (d.msmeDensityScore / 100) * 0.32;
    const servVuln = 0.78 + (1 - a.diversificationScore / 100) * 0.34;

    const rawWeightedPct =
      (d.agricultureSharePct / 100) * params.agriShockPct * agriVuln +
      (d.industrySharePct / 100) * params.industryShockPct * indVuln +
      (d.servicesSharePct / 100) * params.servicesShockPct * servVuln;

    // Overall resilience dampens direct impact up to 24%
    const resilienceDampener = 1 - (resilience / 100) * 0.24;
    const pct = Math.min(35, Math.max(0, rawWeightedPct * regionExposure * resilienceDampener));

    directLossPct.push(pct);
    directLossCr.push((d.gddpCurrentCr * pct) / 100);
  }

  // Step 2: Row-normalized adjacency matrix W multiplication (1-hop + 2-hop Neumann series)
  const multiplyW = (vec: number[]): number[] => {
    const out = new Array<number>(n).fill(0);
    for (let i = 0; i < n; i++) {
      const nbrs = analytics[i].district.neighbors
        .map((id) => idxById.get(id))
        .filter((idx): idx is number => idx !== undefined);
      if (nbrs.length === 0) continue;
      let sum = 0;
      for (const j of nbrs) {
        sum += vec[j];
      }
      out[i] = sum / nbrs.length;
    }
    return out;
  };

  const hop1Pct = multiplyW(directLossPct);
  const hop2Pct = multiplyW(hop1Pct);
  const rho = params.spatialContagionRho;

  const districts: DistrictStressResult[] = [];
  let stateBaselineGddpCr = 0;
  let totalDirectLossCr = 0;
  let totalSpilloverLossCr = 0;
  let totalReliefPackageCr = 0;
  let recoveryWeightedSum = 0;

  for (let i = 0; i < n; i++) {
    const a = analytics[i];
    const d = a.district;

    const spillPct = Math.min(18, Math.max(0, rho * hop1Pct[i] + rho * rho * hop2Pct[i]));
    const dirCr = Number(directLossCr[i].toFixed(1));
    const spCr = Number(((d.gddpCurrentCr * spillPct) / 100).toFixed(1));
    const totCr = Number((dirCr + spCr).toFixed(1));
    const totPct = Number(((totCr / Math.max(1, d.gddpCurrentCr)) * 100).toFixed(2));
    const pciDrawdownRs = Math.round((d.perCapitaIncomeRs * totPct) / 100);

    let severityTier: DistrictStressResult['severityTier'] = 'Contained';
    if (totPct >= 10) severityTier = 'Severe';
    else if (totPct >= 6.5) severityTier = 'Elevated';
    else if (totPct >= 3.5) severityTier = 'Moderate';

    // Recovery horizon in months: rises with shock severity and falls with resilience score
    const recoveryMonths = Number(
      Math.max(2, Math.min(36, totPct * 1.45 * (1.28 - (resilienceScores[i] / 100) * 0.55))).toFixed(1)
    );

    // Targeted fiscal stabilization relief needed (~18% of direct+spillover loss, higher for lower-DEI districts)
    const equityReliefFactor = 0.14 + Math.max(0, (75 - a.deiScore) / 100) * 0.22;
    const reliefNeedCr = Number((totCr * equityReliefFactor).toFixed(1));

    stateBaselineGddpCr += d.gddpCurrentCr;
    totalDirectLossCr += dirCr;
    totalSpilloverLossCr += spCr;
    totalReliefPackageCr += reliefNeedCr;
    recoveryWeightedSum += recoveryMonths * totCr;

    districts.push({
      districtId: d.id,
      districtName: d.name,
      region: d.region,
      devClass: a.devClass,
      baselineGddpCr: d.gddpCurrentCr,
      baselinePciRs: d.perCapitaIncomeRs,
      directLossCr: dirCr,
      spilloverLossCr: spCr,
      totalLossCr: totCr,
      totalLossPct: totPct,
      pciDrawdownRs,
      resilienceScore: resilienceScores[i],
      severityTier,
      recoveryMonths,
      reliefNeedCr,
    });
  }

  const totalGddpAtRiskCr = Number((totalDirectLossCr + totalSpilloverLossCr).toFixed(1));
  const stateGddpLossPct = Number(
    ((totalGddpAtRiskCr / Math.max(1, stateBaselineGddpCr)) * 100).toFixed(2)
  );
  const spilloverSharePct =
    totalGddpAtRiskCr > 0
      ? Number(((totalSpilloverLossCr / totalGddpAtRiskCr) * 100).toFixed(1))
      : 0;
  const avgRecoveryMonths =
    totalGddpAtRiskCr > 0
      ? Number((recoveryWeightedSum / totalGddpAtRiskCr).toFixed(1))
      : 0;

  const regions: RegionName[] = ['North Andhra', 'Coastal Andhra', 'Rayalaseema'];
  const regionalSummary: RegionalStressSummary[] = regions.map((region) => {
    const subset = districts.filter((r) => r.region === region);
    const base = subset.reduce((s, r) => s + r.baselineGddpCr, 0);
    const dir = subset.reduce((s, r) => s + r.directLossCr, 0);
    const sp = subset.reduce((s, r) => s + r.spilloverLossCr, 0);
    const tot = dir + sp;
    const relief = subset.reduce((s, r) => s + r.reliefNeedCr, 0);
    return {
      region,
      districtCount: subset.length,
      baselineGddpCr: Number(base.toFixed(1)),
      directLossCr: Number(dir.toFixed(1)),
      spilloverLossCr: Number(sp.toFixed(1)),
      totalLossCr: Number(tot.toFixed(1)),
      totalLossPct: Number(((tot / Math.max(1, base)) * 100).toFixed(2)),
      reliefNeedCr: Number(relief.toFixed(1)),
    };
  });

  districts.sort((a, b) => b.totalLossCr - a.totalLossCr);

  return {
    preset: params.preset,
    params,
    stateBaselineGddpCr: Number(stateBaselineGddpCr.toFixed(1)),
    totalDirectLossCr: Number(totalDirectLossCr.toFixed(1)),
    totalSpilloverLossCr: Number(totalSpilloverLossCr.toFixed(1)),
    totalGddpAtRiskCr,
    stateGddpLossPct,
    spilloverSharePct,
    totalReliefPackageCr: Number(totalReliefPackageCr.toFixed(1)),
    avgRecoveryMonths,
    severeDistrictCount: districts.filter((d) => d.severityTier === 'Severe').length,
    districts,
    regionalSummary,
  };
}

function escapeCsvCell(raw: string | number): string {
  const str = String(raw);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildStressTestCsv(result: MacroStressTestResult): string {
  const header = [
    'DistrictId',
    'DistrictName',
    'Region',
    'SeverityTier',
    'BaselineGDDP_Cr',
    'DirectLoss_Cr',
    'SpatialSpillover_Cr',
    'TotalGDDPAtRisk_Cr',
    'TotalLoss_Pct',
    'PciDrawdown_Rs',
    'ResilienceScore',
    'RecoveryMonths',
    'FiscalReliefNeed_Cr',
    'ShockPreset',
  ];

  const rows = result.districts.map((r) =>
    [
      r.districtId,
      r.districtName,
      r.region,
      r.severityTier,
      r.baselineGddpCr,
      r.directLossCr,
      r.spilloverLossCr,
      r.totalLossCr,
      r.totalLossPct,
      r.pciDrawdownRs,
      r.resilienceScore,
      r.recoveryMonths,
      r.reliefNeedCr,
      result.preset,
    ]
      .map(escapeCsvCell)
      .join(',')
  );

  return [header.join(','), ...rows].join('\n');
}
