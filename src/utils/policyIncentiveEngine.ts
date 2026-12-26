import { AP_INFRASTRUCTURE_NODES } from '../data/apDistricts';
import { AP_DISTRICT_GEO, AP_HUB_LATLNG, haversineKm } from '../data/apGeoJson';
import { AP_POLICIES, INVESTMENT_SECTORS } from '../data/apSupplemental';
import type {
  ComputedDistrictAnalytics,
  DistrictRecord,
  FinancialProjectInput,
  FinancialResult,
  InvestmentSector,
  PolicyDocument,
  RegionName,
} from '../types/economic';
import {
  computeFinancialFeasibility,
  computeInvestmentOpportunityScore,
} from './analytics';

export type EnterpriseTier = 'msme' | 'large' | 'mega';
export type SocialPriority = 'general' | 'women_sc_st';

export type StrategicCorridorId =
  | 'vcic'
  | 'cbic'
  | 'hbic_re'
  | 'coastal_aqua'
  | 'tribal_agro';

export interface PolicyIncentiveInput {
  districtId: string;
  sectorId: string;
  capexCr?: number;
  enterpriseTier?: EnterpriseTier;
  socialPriority?: SocialPriority;
}

export interface PolicyIncentiveLineItem {
  policyId: string;
  title: string;
  authority: string;
  category: PolicyDocument['category'];
  capitalSubsidyCr: number;
  sgstReimbursementPvCr: number;
  powerLandReliefPvCr: number;
  skillEmploymentGrantCr: number;
  totalIncentivePvCr: number;
  keyMechanism: string;
}

export interface DistrictSiteSelectionRow {
  rank: number;
  districtId: string;
  districtName: string;
  region: RegionName;
  corridorId: StrategicCorridorId;
  corridorName: string;
  corridorTag: string;
  iosScore: number;
  eligiblePolicyCount: number;
  eligiblePolicyIds: string[];
  totalIncentivePvCr: number;
  subsidyShareOfCapexPct: number;
  preNpvCr: number;
  postNpvCr: number;
  npvUpliftCr: number;
  preIrrPct: number | null;
  postIrrPct: number | null;
  irrUpliftBps: number;
  preDscr: number;
  postDscr: number;
  prePaybackYears: number | null;
  postPaybackYears: number | null;
  estimatedDirectJobs: number;
  treasuryRevenue10YrPvCr: number;
  fiscalBcr: number;
  treasuryPaybackYears: number | null;
  nearestHubName: string;
  nearestHubType: string;
  nearestHubKm: number;
  compositeSiteScore: number;
}

export interface CorridorBenchmarkRow {
  corridorId: StrategicCorridorId;
  corridorName: string;
  districtCount: number;
  avgIosScore: number;
  avgPostIrrPct: number;
  avgIrrUpliftBps: number;
  avgSubsidyPct: number;
  avgFiscalBcr: number;
  topDistrictId: string;
  topDistrictName: string;
  topCompositeScore: number;
}

export interface PolicyIncentiveEvaluationResult {
  districtId: string;
  districtName: string;
  region: RegionName;
  corridorId: StrategicCorridorId;
  corridorName: string;
  corridorTag: string;
  sectorId: string;
  sectorName: string;
  capexCr: number;
  enterpriseTier: EnterpriseTier;
  socialPriority: SocialPriority;
  iosScore: number;
  nearestHubName: string;
  nearestHubType: string;
  nearestHubKm: number;
  policyItems: PolicyIncentiveLineItem[];
  stackingCapApplied: boolean;
  stackingCapPct: number;
  totalCapitalSubsidyCr: number;
  totalSgstPvCr: number;
  totalPowerLandPvCr: number;
  totalSkillGrantCr: number;
  totalIncentivePvCr: number;
  subsidyShareOfCapexPct: number;
  preIncentive: FinancialResult;
  postIncentive: FinancialResult;
  npvUpliftCr: number;
  irrUpliftBps: number;
  dscrDelta: number;
  bankabilityVerdict: string;
  estimatedDirectJobs: number;
  estimatedIndirectJobs: number;
  treasuryRevenue10YrPvCr: number;
  netFiscalSurplusCr: number;
  fiscalBcr: number;
  treasuryPaybackYears: number | null;
  districtRankings: DistrictSiteSelectionRow[];
  corridorBenchmarks: CorridorBenchmarkRow[];
  methodologyNote: string;
}

export const ENTERPRISE_TIER_META: Record<
  EnterpriseTier,
  { label: string; capexHint: string; capexCeilingCr: number; jobIntensityPerCr: number }
> = {
  msme: {
    label: 'MSME Enterprise',
    capexHint: '₹10–₹100 Cr · Constituency parks & micro-clusters',
    capexCeilingCr: 45,
    jobIntensityPerCr: 2.35,
  },
  large: {
    label: 'Large Industrial Unit',
    capexHint: '₹100–₹500 Cr · Standard AP Industrial Policy 4.0',
    capexCeilingCr: 120,
    jobIntensityPerCr: 1.45,
  },
  mega: {
    label: 'Mega Anchor Project (>₹500 Cr)',
    capexHint: '₹500–₹5,000 Cr · Tailored VCIC/CBIC/HBIC package',
    capexCeilingCr: 450,
    jobIntensityPerCr: 1.05,
  },
};

export const CORRIDOR_LABELS: Record<StrategicCorridorId, string> = {
  vcic: 'VCIC (Visakhapatnam–Chennai)',
  cbic: 'CBIC (Chennai–Bengaluru)',
  hbic_re: 'HBIC & Rayalaseema Clean Energy',
  coastal_aqua: 'Coastal Delta, Aqua & Ports',
  tribal_agro: 'Eastern Ghats Tribal & Agro',
};

const TRIBAL_PRIORITY_DISTRICTS = new Set([
  'alluri-sitharama-raju',
  'parvathipuram-manyam',
]);

export function classifyIndustrialCorridor(district: DistrictRecord): StrategicCorridorId {
  if (TRIBAL_PRIORITY_DISTRICTS.has(district.id)) return 'tribal_agro';
  const tag = district.corridorTag.toLowerCase();
  if (tag.includes('cbic') || district.id === 'nellore' || district.id === 'tirupati' || district.id === 'chittoor') {
    return 'cbic';
  }
  if (
    tag.includes('hbic') ||
    district.region === 'Rayalaseema'
  ) {
    return 'hbic_re';
  }
  if (
    tag.includes('vcic') ||
    district.id === 'visakhapatnam' ||
    district.id === 'anakapalli' ||
    district.id === 'kakinada' ||
    district.id === 'east-godavari' ||
    district.id === 'ntr' ||
    district.id === 'guntur'
  ) {
    return 'vcic';
  }
  return 'coastal_aqua';
}

function findNearestInfrastructureHub(districtId: string): {
  name: string;
  type: string;
  distanceKm: number;
} {
  const origin = AP_DISTRICT_GEO[districtId];
  if (!origin) {
    return { name: 'Visakhapatnam Port & Industrial Hub', type: 'Port', distanceKm: 120 };
  }
  let best = { name: 'Visakhapatnam Port', type: 'Port', distanceKm: 9999 };
  for (const node of AP_INFRASTRUCTURE_NODES) {
    const coords = AP_HUB_LATLNG[node.id];
    if (!coords) continue;
    const km = haversineKm(origin.latLng[0], origin.latLng[1], coords[0], coords[1]);
    if (km < best.distanceKm) {
      best = { name: node.name, type: node.type, distanceKm: Number(km.toFixed(1)) };
    }
  }
  return best;
}

function buildDistrictCalibratedProject(
  item: ComputedDistrictAnalytics,
  sector: InvestmentSector,
  capexCr: number
): { project: FinancialProjectInput; iosScore: number } {
  const iosScore = computeInvestmentOpportunityScore(item, sector);
  const def = sector.defaultProject;
  const scale = capexCr / Math.max(1, def.capexCr);

  // Higher district readiness reduces logistics/power friction and lifts utilisation smoothly
  const readinessDelta = (iosScore - 65) / 100; // roughly -0.35 to +0.30
  const opexFrictionMult = Math.max(0.91, Math.min(1.09, 1 - readinessDelta * 0.22));
  const utilShift = Math.max(-5, Math.min(5, readinessDelta * 14));
  const growthShift = Math.max(-0.8, Math.min(0.9, readinessDelta * 2.2));

  const project: FinancialProjectInput = {
    ...def,
    districtId: item.district.id,
    capexCr: Number(capexCr.toFixed(2)),
    annualRevenueCr: Number((def.annualRevenueCr * scale).toFixed(2)),
    annualOpexCr: Number((def.annualOpexCr * scale * opexFrictionMult).toFixed(2)),
    capacityUtilisationPct: Number(
      Math.max(68, Math.min(94, def.capacityUtilisationPct + utilShift)).toFixed(1)
    ),
    revenueGrowthPct: Number(
      Math.max(2.0, Math.min(9.5, def.revenueGrowthPct + growthShift)).toFixed(2)
    ),
  };

  return { project, iosScore };
}

function computePolicyLineItems(
  item: ComputedDistrictAnalytics,
  sector: InvestmentSector,
  capexCr: number,
  annualRevenueCr: number,
  enterpriseTier: EnterpriseTier,
  socialPriority: SocialPriority
): {
  items: PolicyIncentiveLineItem[];
  stackingCapApplied: boolean;
  stackingCapPct: number;
  totalCapitalSubsidyCr: number;
  totalSgstPvCr: number;
  totalPowerLandPvCr: number;
  totalSkillGrantCr: number;
  totalIncentivePvCr: number;
} {
  const isPriorityRegion =
    item.district.region === 'Rayalaseema' ||
    item.district.region === 'North Andhra' ||
    TRIBAL_PRIORITY_DISTRICTS.has(item.district.id);
  const regionalBonus = TRIBAL_PRIORITY_DISTRICTS.has(item.district.id)
    ? 0.06
    : isPriorityRegion
    ? 0.035
    : 0;
  const socialBonus = socialPriority === 'women_sc_st' ? 0.05 : 0;

  const matchedPolicies = AP_POLICIES.filter(
    (p) =>
      p.targetSectors.includes(sector.id) &&
      p.targetRegions.includes(item.district.region)
  );

  // Discount factor for 5-year recurring fiscal reimbursements at 11%
  const pv5Factor = 3.696;
  const estAnnualNetSgstCr = annualRevenueCr * 0.038;
  const estDirectJobs = Math.max(
    18,
    Math.round(capexCr * ENTERPRISE_TIER_META[enterpriseTier].jobIntensityPerCr)
  );

  const rawItems: PolicyIncentiveLineItem[] = [];

  for (const policy of matchedPolicies) {
    let capRate = 0;
    let sgstShare = 0;
    let powerLandRate = 0;
    let skillPerJobLakhs = 0;
    let mechanism = '';

    switch (policy.id) {
      case 'POL-IND-2024': {
        if (enterpriseTier === 'mega') {
          capRate = 0.14 + regionalBonus;
          sgstShare = 0.55;
          powerLandRate = 0.032;
          skillPerJobLakhs = 0.35;
          mechanism =
            'Early-bird mega capital subsidy, 5-yr SGST reimbursement & industrial corridor power/stamp duty relief';
        } else if (enterpriseTier === 'large') {
          capRate = 0.12 + regionalBonus;
          sgstShare = 0.45;
          powerLandRate = 0.028;
          skillPerJobLakhs = 0.25;
          mechanism =
            'Standard Industrial Policy 4.0 capital grant, SGST refund & plug-and-play corridor land facilitation';
        } else {
          capRate = 0.08 + regionalBonus;
          sgstShare = 0.3;
          powerLandRate = 0.022;
          skillPerJobLakhs = 0.2;
          mechanism =
            'Single-desk clearance, power tariff reimbursement & industrial park capital grant';
        }
        break;
      }
      case 'POL-FP-2024': {
        capRate = (enterpriseTier === 'msme' ? 0.28 : 0.22) + regionalBonus * 0.7 + socialBonus * 0.6;
        sgstShare = 0.35;
        powerLandRate = 0.024;
        skillPerJobLakhs = 0.18;
        mechanism =
          '25%–35% cold-chain & secondary food-processing capital subsidy + quality lab & interest subvention';
        break;
      }
      case 'POL-CE-2024': {
        capRate = 0.11 + (item.district.region === 'Rayalaseema' ? 0.04 : 0.02);
        sgstShare = 0.42;
        powerLandRate = 0.048;
        skillPerJobLakhs = 0.22;
        mechanism =
          'Transmission evacuation, electricity duty & SGST exemptions for RE, BESS & green hydrogen';
        break;
      }
      case 'POL-MAR-2024': {
        capRate = 0.1 + (item.district.portRailAccessScore >= 70 ? 0.03 : 0.01);
        sgstShare = 0.28;
        powerLandRate = 0.036;
        skillPerJobLakhs = 0.15;
        mechanism =
          'Port-led multimodal rail-road last-mile funding & coastal logistics warehousing land relief';
        break;
      }
      case 'POL-IT-2024': {
        capRate = 0.14 + (enterpriseTier === 'mega' ? 0.03 : 0.01);
        sgstShare = 0.3;
        powerLandRate = 0.026;
        skillPerJobLakhs = 0.55;
        mechanism =
          'GCC/IT campus capital & rental subsidy + local engineering graduate skilling reimbursement';
        break;
      }
      case 'POL-MSME-2024': {
        if (enterpriseTier !== 'msme') {
          // Non-MSME units only receive vendor/cluster supplier development spillover if applicable
          continue;
        }
        capRate = 0.24 + regionalBonus + socialBonus;
        sgstShare = 0.35;
        powerLandRate = 0.025;
        skillPerJobLakhs = 0.25;
        mechanism =
          'One Family–One Entrepreneur 35%–45% priority MSME capital subsidy & credit guarantee fee refund';
        break;
      }
      default:
        continue;
    }

    const tierCeiling = ENTERPRISE_TIER_META[enterpriseTier].capexCeilingCr;
    const capitalSubsidyCr = Math.min(tierCeiling, capexCr * capRate);
    const sgstReimbursementPvCr = Math.min(capexCr * 0.22, estAnnualNetSgstCr * sgstShare * pv5Factor);
    const powerLandReliefPvCr = capexCr * powerLandRate;
    const skillEmploymentGrantCr = Math.min(capexCr * 0.05, (estDirectJobs * skillPerJobLakhs) / 100);
    const totalIncentivePvCr =
      capitalSubsidyCr + sgstReimbursementPvCr + powerLandReliefPvCr + skillEmploymentGrantCr;

    rawItems.push({
      policyId: policy.id,
      title: policy.title,
      authority: policy.authority,
      category: policy.category,
      capitalSubsidyCr: Number(capitalSubsidyCr.toFixed(2)),
      sgstReimbursementPvCr: Number(sgstReimbursementPvCr.toFixed(2)),
      powerLandReliefPvCr: Number(powerLandReliefPvCr.toFixed(2)),
      skillEmploymentGrantCr: Number(skillEmploymentGrantCr.toFixed(2)),
      totalIncentivePvCr: Number(totalIncentivePvCr.toFixed(2)),
      keyMechanism: mechanism,
    });
  }

  // Enforce realistic Government of AP cumulative policy stacking cap
  const stackingCapPct =
    socialPriority === 'women_sc_st' || TRIBAL_PRIORITY_DISTRICTS.has(item.district.id)
      ? 48
      : enterpriseTier === 'msme'
      ? 44
      : 38;
  const maxAllowedIncentiveCr = (capexCr * stackingCapPct) / 100;
  const rawTotal = rawItems.reduce((s, r) => s + r.totalIncentivePvCr, 0);
  const scaleFactor = rawTotal > maxAllowedIncentiveCr && rawTotal > 0 ? maxAllowedIncentiveCr / rawTotal : 1;
  const stackingCapApplied = scaleFactor < 0.999;

  const items = rawItems.map((r) => ({
    ...r,
    capitalSubsidyCr: Number((r.capitalSubsidyCr * scaleFactor).toFixed(2)),
    sgstReimbursementPvCr: Number((r.sgstReimbursementPvCr * scaleFactor).toFixed(2)),
    powerLandReliefPvCr: Number((r.powerLandReliefPvCr * scaleFactor).toFixed(2)),
    skillEmploymentGrantCr: Number((r.skillEmploymentGrantCr * scaleFactor).toFixed(2)),
    totalIncentivePvCr: Number((r.totalIncentivePvCr * scaleFactor).toFixed(2)),
  }));

  const totalCapitalSubsidyCr = Number(
    items.reduce((s, r) => s + r.capitalSubsidyCr, 0).toFixed(2)
  );
  const totalSgstPvCr = Number(
    items.reduce((s, r) => s + r.sgstReimbursementPvCr, 0).toFixed(2)
  );
  const totalPowerLandPvCr = Number(
    items.reduce((s, r) => s + r.powerLandReliefPvCr, 0).toFixed(2)
  );
  const totalSkillGrantCr = Number(
    items.reduce((s, r) => s + r.skillEmploymentGrantCr, 0).toFixed(2)
  );
  const totalIncentivePvCr = Number(
    items.reduce((s, r) => s + r.totalIncentivePvCr, 0).toFixed(2)
  );

  return {
    items,
    stackingCapApplied,
    stackingCapPct,
    totalCapitalSubsidyCr,
    totalSgstPvCr,
    totalPowerLandPvCr,
    totalSkillGrantCr,
    totalIncentivePvCr,
  };
}

function evaluateSingleDistrictCore(
  item: ComputedDistrictAnalytics,
  sector: InvestmentSector,
  capexCr: number,
  enterpriseTier: EnterpriseTier,
  socialPriority: SocialPriority
) {
  const { project, iosScore } = buildDistrictCalibratedProject(item, sector, capexCr);
  const preIncentive = computeFinancialFeasibility(project);

  const incentives = computePolicyLineItems(
    item,
    sector,
    capexCr,
    project.annualRevenueCr,
    enterpriseTier,
    socialPriority
  );

  // Convert recurring fiscal incentives (SGST + power/land + skill PV) into annualized OPEX reduction over project life
  const r = project.discountRatePct / 100;
  const annuityFactor =
    r > 0
      ? (1 - Math.pow(1 + r, -project.projectLifeYears)) / r
      : project.projectLifeYears;
  const recurringPvCr =
    incentives.totalSgstPvCr + incentives.totalPowerLandPvCr + incentives.totalSkillGrantCr;
  const annualOpexOffsetCr = annuityFactor > 0 ? recurringPvCr / annuityFactor : 0;

  // Capital subsidy reduces effective equity/project CAPEX outlay; cap reduction at 50% of CAPEX for stability
  const effectiveCapexCr = Math.max(
    capexCr * 0.5,
    capexCr - incentives.totalCapitalSubsidyCr
  );
  const effectiveOpexCr = Math.max(
    project.annualOpexCr * 0.62,
    project.annualOpexCr - annualOpexOffsetCr
  );

  const postProject: FinancialProjectInput = {
    ...project,
    capexCr: Number(effectiveCapexCr.toFixed(2)),
    annualOpexCr: Number(effectiveOpexCr.toFixed(2)),
  };
  const postIncentive = computeFinancialFeasibility(postProject);

  const npvUpliftCr = Number((postIncentive.npvCr - preIncentive.npvCr).toFixed(2));
  const irrUpliftBps =
    preIncentive.irrPct !== null && postIncentive.irrPct !== null
      ? Math.round((postIncentive.irrPct - preIncentive.irrPct) * 100)
      : 0;
  const dscrDelta = Number((postIncentive.avgDscr - preIncentive.avgDscr).toFixed(2));

  // State Treasury 10-year gross fiscal revenue PV:
  // Direct SGST share (5.5% of gross revenue value-add), indirect supply-chain/payroll tax (1.6% of rev), stamp/power duties (0.6% of CAPEX/yr)
  let treasuryRevenue10YrPvCr = 0;
  let cumTreasury = 0;
  let treasuryPaybackYears: number | null = null;
  const stateDiscountRate = 0.085;

  for (let t = 0; t < Math.min(10, postIncentive.cashFlows.length); t++) {
    const cf = postIncentive.cashFlows[t];
    const yr = t + 1;
    const annualStateTaxCr =
      cf.revenueCr * 0.055 + cf.revenueCr * 0.016 + capexCr * 0.005;
    const pv = annualStateTaxCr / Math.pow(1 + stateDiscountRate, yr);
    treasuryRevenue10YrPvCr += pv;

    const prevCum = cumTreasury;
    cumTreasury += annualStateTaxCr;
    if (
      treasuryPaybackYears === null &&
      incentives.totalIncentivePvCr > 0 &&
      cumTreasury >= incentives.totalIncentivePvCr
    ) {
      const frac =
        annualStateTaxCr > 0
          ? (incentives.totalIncentivePvCr - prevCum) / annualStateTaxCr
          : 0;
      treasuryPaybackYears = Number((yr - 1 + Math.max(0, Math.min(1, frac))).toFixed(2));
    }
  }

  treasuryRevenue10YrPvCr = Number(treasuryRevenue10YrPvCr.toFixed(2));
  const netFiscalSurplusCr = Number(
    (treasuryRevenue10YrPvCr - incentives.totalIncentivePvCr).toFixed(2)
  );
  const fiscalBcr =
    incentives.totalIncentivePvCr > 0.1
      ? Number((treasuryRevenue10YrPvCr / incentives.totalIncentivePvCr).toFixed(2))
      : 0;

  const estimatedDirectJobs = Math.max(
    18,
    Math.round(capexCr * ENTERPRISE_TIER_META[enterpriseTier].jobIntensityPerCr)
  );
  const estimatedIndirectJobs = Math.round(estimatedDirectJobs * 1.85);
  const nearestHub = findNearestInfrastructureHub(item.district.id);
  const corridorId = classifyIndustrialCorridor(item.district);

  return {
    iosScore,
    corridorId,
    corridorName: CORRIDOR_LABELS[corridorId],
    nearestHub,
    incentives,
    preIncentive,
    postIncentive,
    npvUpliftCr,
    irrUpliftBps,
    dscrDelta,
    estimatedDirectJobs,
    estimatedIndirectJobs,
    treasuryRevenue10YrPvCr,
    netFiscalSurplusCr,
    fiscalBcr,
    treasuryPaybackYears,
  };
}

export function evaluatePolicyIncentiveRoi(
  analytics: ComputedDistrictAnalytics[],
  input: PolicyIncentiveInput
): PolicyIncentiveEvaluationResult {
  const sector =
    INVESTMENT_SECTORS.find((s) => s.id === input.sectorId) ?? INVESTMENT_SECTORS[1];
  const targetItem =
    analytics.find((a) => a.district.id === input.districtId) ?? analytics[0];

  const capexCr = Number(
    Math.max(10, Math.min(5000, input.capexCr ?? sector.defaultProject.capexCr)).toFixed(2)
  );
  const enterpriseTier: EnterpriseTier =
    input.enterpriseTier ??
    (capexCr <= 100 ? 'msme' : capexCr >= 500 ? 'mega' : 'large');
  const socialPriority: SocialPriority = input.socialPriority ?? 'general';

  const evaluatedAll = analytics.map((item) => {
    const core = evaluateSingleDistrictCore(
      item,
      sector,
      capexCr,
      enterpriseTier,
      socialPriority
    );
    return { item, core };
  });

  // Normalize post-IRR & hub proximity & fiscal BCR to compute composite Site-Selection Score (0–100)
  const postIrrs = evaluatedAll.map((e) => e.core.postIncentive.irrPct ?? 0);
  const minIrr = Math.min(...postIrrs);
  const maxIrr = Math.max(...postIrrs);
  const irrSpan = Math.max(1, maxIrr - minIrr);

  const fiscalBcrs = evaluatedAll.map((e) => e.core.fiscalBcr);
  const maxBcr = Math.max(1, ...fiscalBcrs);

  const rankedRaw = evaluatedAll.map(({ item, core }) => {
    const irrNorm = (((core.postIncentive.irrPct ?? 0) - minIrr) / irrSpan) * 100;
    const hubProxScore = Math.max(15, Math.min(100, 100 - core.nearestHub.distanceKm * 0.42));
    const bcrNorm = Math.min(100, (core.fiscalBcr / maxBcr) * 100);
    const compositeSiteScore = Number(
      (
        0.42 * core.iosScore +
        0.34 * irrNorm +
        0.14 * hubProxScore +
        0.1 * bcrNorm
      ).toFixed(1)
    );

    return {
      rank: 0,
      districtId: item.district.id,
      districtName: item.district.name,
      region: item.district.region,
      corridorId: core.corridorId,
      corridorName: core.corridorName,
      corridorTag: item.district.corridorTag,
      iosScore: core.iosScore,
      eligiblePolicyCount: core.incentives.items.length,
      eligiblePolicyIds: core.incentives.items.map((p) => p.policyId),
      totalIncentivePvCr: core.incentives.totalIncentivePvCr,
      subsidyShareOfCapexPct: Number(
        ((core.incentives.totalIncentivePvCr / capexCr) * 100).toFixed(1)
      ),
      preNpvCr: core.preIncentive.npvCr,
      postNpvCr: core.postIncentive.npvCr,
      npvUpliftCr: core.npvUpliftCr,
      preIrrPct: core.preIncentive.irrPct,
      postIrrPct: core.postIncentive.irrPct,
      irrUpliftBps: core.irrUpliftBps,
      preDscr: core.preIncentive.avgDscr,
      postDscr: core.postIncentive.avgDscr,
      prePaybackYears: core.preIncentive.simplePaybackYears,
      postPaybackYears: core.postIncentive.simplePaybackYears,
      estimatedDirectJobs: core.estimatedDirectJobs,
      treasuryRevenue10YrPvCr: core.treasuryRevenue10YrPvCr,
      fiscalBcr: core.fiscalBcr,
      treasuryPaybackYears: core.treasuryPaybackYears,
      nearestHubName: core.nearestHub.name,
      nearestHubType: core.nearestHub.type,
      nearestHubKm: core.nearestHub.distanceKm,
      compositeSiteScore,
    } satisfies DistrictSiteSelectionRow;
  });

  rankedRaw.sort((a, b) => b.compositeSiteScore - a.compositeSiteScore);
  rankedRaw.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  // Corridor benchmarks
  const corridorIds: StrategicCorridorId[] = [
    'vcic',
    'cbic',
    'hbic_re',
    'coastal_aqua',
    'tribal_agro',
  ];
  const corridorBenchmarks: CorridorBenchmarkRow[] = corridorIds
    .map((cid) => {
      const subset = rankedRaw.filter((r) => r.corridorId === cid);
      if (subset.length === 0) return null;
      const top = subset[0];
      const avg = (fn: (r: DistrictSiteSelectionRow) => number) =>
        subset.reduce((s, r) => s + fn(r), 0) / subset.length;
      return {
        corridorId: cid,
        corridorName: CORRIDOR_LABELS[cid],
        districtCount: subset.length,
        avgIosScore: Number(avg((r) => r.iosScore).toFixed(1)),
        avgPostIrrPct: Number(avg((r) => r.postIrrPct ?? 0).toFixed(2)),
        avgIrrUpliftBps: Math.round(avg((r) => r.irrUpliftBps)),
        avgSubsidyPct: Number(avg((r) => r.subsidyShareOfCapexPct).toFixed(1)),
        avgFiscalBcr: Number(avg((r) => r.fiscalBcr).toFixed(2)),
        topDistrictId: top.districtId,
        topDistrictName: top.districtName,
        topCompositeScore: top.compositeSiteScore,
      };
    })
    .filter((c): c is CorridorBenchmarkRow => c !== null)
    .sort((a, b) => b.topCompositeScore - a.topCompositeScore);

  const targetEval = evaluatedAll.find((e) => e.item.district.id === targetItem.district.id)!;
  const tc = targetEval.core;

  let bankabilityVerdict = 'Sub-Hurdle (Restructuring Required)';
  const postIrr = tc.postIncentive.irrPct ?? 0;
  const preIrr = tc.preIncentive.irrPct ?? 0;
  if (postIrr >= sector.defaultProject.discountRatePct + 4 && tc.postIncentive.avgDscr >= 1.35) {
    bankabilityVerdict =
      preIrr < sector.defaultProject.discountRatePct + 2
        ? 'Policy-Catalyzed Bankable (Incentives Unlock Viability)'
        : 'High-Conviction Bankable (Strong Corridor Returns)';
  } else if (tc.postIncentive.npvCr > 0 && tc.postIncentive.avgDscr >= 1.15) {
    bankabilityVerdict = 'Bankable with AP Policy Package';
  }

  return {
    districtId: targetItem.district.id,
    districtName: targetItem.district.name,
    region: targetItem.district.region,
    corridorId: tc.corridorId,
    corridorName: tc.corridorName,
    corridorTag: targetItem.district.corridorTag,
    sectorId: sector.id,
    sectorName: sector.name,
    capexCr,
    enterpriseTier,
    socialPriority,
    iosScore: tc.iosScore,
    nearestHubName: tc.nearestHub.name,
    nearestHubType: tc.nearestHub.type,
    nearestHubKm: tc.nearestHub.distanceKm,
    policyItems: tc.incentives.items,
    stackingCapApplied: tc.incentives.stackingCapApplied,
    stackingCapPct: tc.incentives.stackingCapPct,
    totalCapitalSubsidyCr: tc.incentives.totalCapitalSubsidyCr,
    totalSgstPvCr: tc.incentives.totalSgstPvCr,
    totalPowerLandPvCr: tc.incentives.totalPowerLandPvCr,
    totalSkillGrantCr: tc.incentives.totalSkillGrantCr,
    totalIncentivePvCr: tc.incentives.totalIncentivePvCr,
    subsidyShareOfCapexPct: Number(((tc.incentives.totalIncentivePvCr / capexCr) * 100).toFixed(1)),
    preIncentive: tc.preIncentive,
    postIncentive: tc.postIncentive,
    npvUpliftCr: tc.npvUpliftCr,
    irrUpliftBps: tc.irrUpliftBps,
    dscrDelta: tc.dscrDelta,
    bankabilityVerdict,
    estimatedDirectJobs: tc.estimatedDirectJobs,
    estimatedIndirectJobs: tc.estimatedIndirectJobs,
    treasuryRevenue10YrPvCr: tc.treasuryRevenue10YrPvCr,
    netFiscalSurplusCr: tc.netFiscalSurplusCr,
    fiscalBcr: tc.fiscalBcr,
    treasuryPaybackYears: tc.treasuryPaybackYears,
    districtRankings: rankedRaw,
    corridorBenchmarks,
    methodologyNote:
      'Evaluates Unlevered FCFF DCF before and after calibrated AP Policy 4.0 capital subsidies, 5-year SGST refunds, power/stamp-duty relief, and skilling grants subject to cumulative stacking ceilings. Treasury Fiscal BCR compares 10-year discounted AP state GST/indirect tax inflows against incentive PV.',
  };
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  const formulaSafe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(formulaSafe)
    ? `"${formulaSafe.replace(/"/g, '""')}"`
    : formulaSafe;
}

export function policySiteSelectionToCsv(result: PolicyIncentiveEvaluationResult): string {
  const headers = [
    'Rank',
    'District_ID',
    'District_Name',
    'Region',
    'Corridor',
    'Sector',
    'CAPEX_Cr',
    'Enterprise_Tier',
    'IOS_Score',
    'Eligible_Policies',
    'Total_Incentive_PV_Cr',
    'Subsidy_Pct_CAPEX',
    'Pre_NPV_Cr',
    'Post_NPV_Cr',
    'NPV_Uplift_Cr',
    'Pre_IRR_Pct',
    'Post_IRR_Pct',
    'IRR_Uplift_Bps',
    'Post_DSCR',
    'Est_Direct_Jobs',
    'Treasury_10Yr_PV_Cr',
    'Fiscal_BCR',
    'Nearest_Hub',
    'Hub_Distance_Km',
    'Composite_Site_Score',
  ];

  const lines = [
    headers.join(','),
    ...result.districtRankings.map((r) =>
      [
        r.rank,
        r.districtId,
        r.districtName,
        r.region,
        r.corridorName,
        result.sectorName,
        result.capexCr,
        result.enterpriseTier,
        r.iosScore,
        r.eligiblePolicyIds.join('; '),
        r.totalIncentivePvCr,
        r.subsidyShareOfCapexPct,
        r.preNpvCr,
        r.postNpvCr,
        r.npvUpliftCr,
        r.preIrrPct ?? '',
        r.postIrrPct ?? '',
        r.irrUpliftBps,
        r.postDscr,
        r.estimatedDirectJobs,
        r.treasuryRevenue10YrPvCr,
        r.fiscalBcr,
        r.nearestHubName,
        r.nearestHubKm,
        r.compositeSiteScore,
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  return lines.join('\n');
}
