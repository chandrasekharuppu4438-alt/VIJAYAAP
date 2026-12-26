import type { ComputedDistrictAnalytics } from '../types/economic';

export type WorkforcePresetId =
  | 'status_quo_migration'
  | 'vizag_amaravati_gcc'
  | 'corridor_iti_apprenticeship'
  | 'women_lfpr_demographic_dividend';

export interface WorkforceSimulationInput {
  preset?: WorkforcePresetId;
  targetFemaleLfprPct?: number;
  annualUpskillingLakh?: number;
  stemRetentionBoostPct?: number;
  itGccWageArbitragePct?: number;
  skillingBudgetCrYr?: number;
  focusDistrictId?: string;
}

export interface WorkforcePresetSpec {
  id: WorkforcePresetId;
  label: string;
  shortLabel: string;
  description: string;
  recommendedSectorId: 'it-services' | 'manufacturing' | 'food-processing' | 'renewable-energy';
  targetFemaleLfprPct: number;
  annualUpskillingLakh: number;
  stemRetentionBoostPct: number;
  itGccWageArbitragePct: number;
  skillingBudgetCrYr: number;
}

export const WORKFORCE_PRESETS: Record<WorkforcePresetId, WorkforcePresetSpec> = {
  status_quo_migration: {
    id: 'status_quo_migration',
    label: 'Status Quo Out-Migration Baseline (2025–2035)',
    shortLabel: 'Baseline Migration',
    description: 'Continues historical 37% female LFPR and ~62% engineering graduate out-migration to Hyderabad, Bengaluru, and Chennai.',
    recommendedSectorId: 'food-processing',
    targetFemaleLfprPct: 37.0,
    annualUpskillingLakh: 3.0,
    stemRetentionBoostPct: 10,
    itGccWageArbitragePct: 24,
    skillingBudgetCrYr: 900,
  },
  vizag_amaravati_gcc: {
    id: 'vizag_amaravati_gcc',
    label: 'Vizag–Amaravati–Tirupati Tier-2 IT & GCC Hub',
    shortLabel: 'IT & GCC Hubs',
    description: 'Retains AP STEM graduates in Visakhapatnam, NTR, Guntur, and Tirupati with 34% metro cost arbitrage under POL-IT-2024.',
    recommendedSectorId: 'it-services',
    targetFemaleLfprPct: 44.5,
    annualUpskillingLakh: 7.5,
    stemRetentionBoostPct: 45,
    itGccWageArbitragePct: 34,
    skillingBudgetCrYr: 2400,
  },
  corridor_iti_apprenticeship: {
    id: 'corridor_iti_apprenticeship',
    label: 'VCIC & CBIC Industrial ITI, EV & Electronics Push',
    shortLabel: 'Corridor ITI Push',
    description: 'Scales APSSDC industry-embedded ITI/polytechnic apprenticeships across Tirupati, Nellore, Anakapalli, and Sri Sathya Sai.',
    recommendedSectorId: 'manufacturing',
    targetFemaleLfprPct: 46.0,
    annualUpskillingLakh: 10.0,
    stemRetentionBoostPct: 38,
    itGccWageArbitragePct: 30,
    skillingBudgetCrYr: 3200,
  },
  women_lfpr_demographic_dividend: {
    id: 'women_lfpr_demographic_dividend',
    label: 'Inclusive Women LFPR & Swarna Andhra Skill Mission',
    shortLabel: 'Demographic Dividend',
    description: 'Raises female workforce participation to 53%, trains 12.5 lakh youth/yr, and unlocks peak demographic GSDP growth.',
    recommendedSectorId: 'manufacturing',
    targetFemaleLfprPct: 53.0,
    annualUpskillingLakh: 12.5,
    stemRetentionBoostPct: 56,
    itGccWageArbitragePct: 36,
    skillingBudgetCrYr: 4400,
  },
};

export interface WorkforceYearlyPoint {
  year: number;
  activeWorkforceLakh: number;
  femaleLfprPct: number;
  stemRetentionRatePct: number;
  cumulativeFormalJobsLakh: number;
  laborProductivityLakhRs: number;
  annualGsdpDividendKCr: number;
}

export interface DistrictWorkforceRow {
  districtId: string;
  districtName: string;
  region: string;
  talentArchetype: 'Tier-2 IT & GCC Magnet' | 'Industrial Corridor Skilled Hub' | 'Emerging Polytechnic Cluster' | 'Rural Upskilling Frontier';
  workingAgePopLakh: number;
  annualStemGradsK: number;
  annualItiTechsK: number;
  femaleLfpr2035Pct: number;
  stemRetentionPct: number;
  skilledWageRsMonth: number;
  metroCostArbitragePct: number;
  talentReadinessScore: number;
  projectedFormalJobs10YrK: number;
  humanCapitalGsdpUpliftCr: number;
  bestMatchedSectorId: 'it-services' | 'manufacturing' | 'food-processing' | 'renewable-energy';
}

export interface WorkforceDividendResult {
  preset: WorkforcePresetId;
  presetLabel: string;
  targetFemaleLfprPct: number;
  annualUpskillingLakh: number;
  stemRetentionBoostPct: number;
  itGccWageArbitragePct: number;
  skillingBudgetCrYr: number;
  // Executive KPIs
  baselineWorkingAgeLakh: number;
  femaleLfpr2025Pct: number;
  femaleLfpr2035Pct: number;
  stemRetention2035Pct: number;
  totalFormalJobs10YrLakh: number;
  annualGsdpDividend2035Cr: number;
  cumulativeGsdpDividendLakhCr: number;
  skillingFiscalRoiMultiple: number;
  avgTalentReadinessScore: number;
  avgMetroWageArbitragePct: number;
  dividendStatus: 'High Demographic Dividend' | 'Moderate Skill Catch-Up' | 'Out-Migration Drag';
  yearlyTrajectory: WorkforceYearlyPoint[];
  districts: DistrictWorkforceRow[];
  focusDistrict: DistrictWorkforceRow;
}

const GCC_UNIVERSITY_HUBS = new Set([
  'visakhapatnam',
  'ntr',
  'guntur',
  'tirupati',
  'east-godavari',
  'kakinada',
]);

const INDUSTRIAL_ITI_HUBS = new Set([
  'tirupati',
  'nellore',
  'anakapalli',
  'sri-sathya-sai',
  'anantapur',
  'kurnool',
  'krishna',
  'chittoor',
  'ysr-kadapa',
]);

export function simulateWorkforceDividend(
  analytics: ComputedDistrictAnalytics[],
  rawInput: WorkforceSimulationInput = {}
): WorkforceDividendResult {
  const preset: WorkforcePresetId = rawInput.preset ?? 'vizag_amaravati_gcc';
  const spec = WORKFORCE_PRESETS[preset];

  const targetFemaleLfprPct = Number(
    Math.max(32, Math.min(56, rawInput.targetFemaleLfprPct ?? spec.targetFemaleLfprPct)).toFixed(1)
  );
  const annualUpskillingLakh = Number(
    Math.max(2.0, Math.min(14.0, rawInput.annualUpskillingLakh ?? spec.annualUpskillingLakh)).toFixed(1)
  );
  const stemRetentionBoostPct = Number(
    Math.max(0, Math.min(65, rawInput.stemRetentionBoostPct ?? spec.stemRetentionBoostPct)).toFixed(0)
  );
  const itGccWageArbitragePct = Number(
    Math.max(18, Math.min(42, rawInput.itGccWageArbitragePct ?? spec.itGccWageArbitragePct)).toFixed(0)
  );
  const skillingBudgetCrYr = Math.round(
    Math.max(500, Math.min(5500, rawInput.skillingBudgetCrYr ?? spec.skillingBudgetCrYr))
  );

  const baselineStatePopLakh = analytics.reduce((s, a) => s + a.district.populationLakhs, 0);
  const baselineGsdpCr = analytics.reduce((s, a) => s + a.district.gddpCurrentCr, 0);
  const baselineWorkingAgeLakh = Number((baselineStatePopLakh * 0.642).toFixed(1));

  // Step 1: 2025-2035 Statewide Workforce Trajectory (11 points)
  const femaleLfpr2025Pct = 36.2;
  const baseStemRetention2025Pct = 36.0;
  const targetStemRetention2035Pct = Number(
    Math.min(86, baseStemRetention2025Pct + stemRetentionBoostPct * 0.72).toFixed(1)
  );

  // Male LFPR ~75.5% stable; total active workforce responds directly to female LFPR gains
  const baseActiveWorkforce2025 = baselineWorkingAgeLakh * ((75.5 + femaleLfpr2025Pct) / 200);
  const baseProductivity2025LakhRs = baselineGsdpCr / (baseActiveWorkforce2025 * 1000); // ₹ Cr / (Lakh * 1000) = ₹ Lakh / worker

  const yearlyTrajectory: WorkforceYearlyPoint[] = [];
  let cumulativeFormalJobsLakh = 0;
  let cumulativeGsdpDividendCr = 0;

  for (let idx = 0; idx <= 10; idx++) {
    const year = 2025 + idx;
    const progress = idx / 10;
    const ramp = Math.pow(progress, 1.05);

    const activeFemaleLfpr = Number(
      (femaleLfpr2025Pct + (targetFemaleLfprPct - femaleLfpr2025Pct) * ramp).toFixed(1)
    );
    const activeStemRetention = Number(
      (baseStemRetention2025Pct + (targetStemRetention2035Pct - baseStemRetention2025Pct) * ramp).toFixed(1)
    );
    const workingAgeYr = baselineWorkingAgeLakh * Math.pow(1.0055, idx);
    const activeWorkforceLakh = Number(
      (workingAgeYr * ((75.5 + activeFemaleLfpr) / 200)).toFixed(1)
    );

    // Annual formal industrial + GCC job absorption driven by upskilling, retention, wage arbitrage & budget
    const budgetFactor = 0.78 + Math.min(0.45, skillingBudgetCrYr / 6000);
    const arbitrageFactor = 0.85 + (itGccWageArbitragePct / 100) * 0.75;
    const annualNewFormalJobsLakh =
      idx === 0
        ? 0
        : (annualUpskillingLakh * 0.34 + (activeStemRetention - 32) * 0.045 + (activeFemaleLfpr - 35) * 0.09) *
          budgetFactor *
          arbitrageFactor;
    cumulativeFormalJobsLakh = Number((cumulativeFormalJobsLakh + annualNewFormalJobsLakh).toFixed(2));

    // Labor productivity grows from baseline with human-capital deepening
    const prodGrowthRate =
      0.052 +
      (annualUpskillingLakh / 14) * 0.016 +
      (stemRetentionBoostPct / 65) * 0.014 +
      ((targetFemaleLfprPct - 36) / 20) * 0.008;
    const laborProductivityLakhRs = Number(
      (baseProductivity2025LakhRs * Math.pow(1 + prodGrowthRate, idx)).toFixed(2)
    );

    // Incremental GSDP dividend vs. status-quo counterfactual (₹ Cr)
    const lfprExtraWorkersLakh = Math.max(0, activeWorkforceLakh - workingAgeYr * ((75.5 + femaleLfpr2025Pct) / 200));
    const upskillProdGainCr = cumulativeFormalJobsLakh * 1000 * (laborProductivityLakhRs * 0.38);
    const lfprDividendCr = lfprExtraWorkersLakh * 1000 * (laborProductivityLakhRs * 0.58);
    const annualDividendCr = Math.round((upskillProdGainCr + lfprDividendCr) * 0.42);
    cumulativeGsdpDividendCr += annualDividendCr;

    yearlyTrajectory.push({
      year,
      activeWorkforceLakh,
      femaleLfprPct: activeFemaleLfpr,
      stemRetentionRatePct: activeStemRetention,
      cumulativeFormalJobsLakh,
      laborProductivityLakhRs,
      annualGsdpDividendKCr: Number((annualDividendCr / 1000).toFixed(1)),
    });
  }

  const lastYr = yearlyTrajectory[yearlyTrajectory.length - 1];

  // Step 2: 26-District Workforce & Skill-Matching Breakdown
  const rawRows = analytics.map((a) => {
    const id = a.district.id;
    const pop = a.district.populationLakhs;
    const workingAgePopLakh = Number((pop * 0.642).toFixed(2));
    const hdScore = a.dimScores.humanDev;
    const indScore = a.dimScores.industrial;
    const infraScore = a.dimScores.infrastructure;

    const isGccHub = GCC_UNIVERSITY_HUBS.has(id);
    const isItiHub = INDUSTRIAL_ITI_HUBS.has(id);

    const stemWeight = (isGccHub ? 1.85 : 0.78) * (0.65 + hdScore / 120) * pop;
    const itiWeight = (isItiHub ? 1.45 : 0.92) * (0.65 + indScore / 130) * pop;

    return {
      item: a,
      workingAgePopLakh,
      isGccHub,
      isItiHub,
      hdScore,
      indScore,
      infraScore,
      stemWeight,
      itiWeight,
    };
  });

  const sumStemW = rawRows.reduce((s, r) => s + r.stemWeight, 0);
  const sumItiW = rawRows.reduce((s, r) => s + r.itiWeight, 0);

  // AP produces ~1.85 lakh STEM/Engg grads + upskilling pool across districts
  const totalStemPoolK = 185 + annualUpskillingLakh * 14;
  const totalItiPoolK = 240 + annualUpskillingLakh * 36;

  const districts: DistrictWorkforceRow[] = rawRows
    .map((r) => {
      const id = r.item.district.id;
      const annualStemGradsK = Number(((r.stemWeight / sumStemW) * totalStemPoolK).toFixed(1));
      const annualItiTechsK = Number(((r.itiWeight / sumItiW) * totalItiPoolK).toFixed(1));

      const localFemaleLfpr = Number(
        Math.max(
          30,
          Math.min(60, targetFemaleLfprPct + (r.hdScore - 58) * 0.14 + (r.isGccHub ? 2.2 : 0))
        ).toFixed(1)
      );
      const localRetention = Number(
        Math.max(
          22,
          Math.min(90, targetStemRetention2035Pct + (r.isGccHub ? 8.5 : r.isItiHub ? 2.5 : -6.0))
        ).toFixed(1)
      );

      // Monthly skilled wage vs ₹48,000/mo Tier-1 metro baseline
      const arbitrageLocal = Number(
        Math.max(
          15,
          Math.min(48, itGccWageArbitragePct + (r.isGccHub ? -3.5 : r.isItiHub ? 1.0 : 5.5))
        ).toFixed(1)
      );
      const skilledWageRsMonth = Math.round(48_000 * (1 - arbitrageLocal / 100));

      const talentReadinessScore = Number(
        Math.max(
          32,
          Math.min(
            96,
            r.hdScore * 0.34 +
              r.infraScore * 0.22 +
              r.indScore * 0.18 +
              (localRetention / 90) * 14 +
              (localFemaleLfpr / 60) * 12
          )
        ).toFixed(1)
      );

      const jobShare = (r.stemWeight / sumStemW) * 0.45 + (r.itiWeight / sumItiW) * 0.55;
      const projectedFormalJobs10YrK = Number((cumulativeFormalJobsLakh * 100 * jobShare).toFixed(1));
      const humanCapitalGsdpUpliftCr = Math.round(lastYr.annualGsdpDividendKCr * 1000 * jobShare);

      let talentArchetype: DistrictWorkforceRow['talentArchetype'] = 'Rural Upskilling Frontier';
      let bestMatchedSectorId: DistrictWorkforceRow['bestMatchedSectorId'] = 'food-processing';
      if (r.isGccHub) {
        talentArchetype = 'Tier-2 IT & GCC Magnet';
        bestMatchedSectorId = 'it-services';
      } else if (r.isItiHub) {
        talentArchetype = 'Industrial Corridor Skilled Hub';
        bestMatchedSectorId =
          id === 'anantapur' || id === 'kurnool' || id === 'ysr-kadapa'
            ? 'renewable-energy'
            : 'manufacturing';
      } else if (r.hdScore >= 56) {
        talentArchetype = 'Emerging Polytechnic Cluster';
        bestMatchedSectorId = 'manufacturing';
      }

      return {
        districtId: id,
        districtName: r.item.district.name,
        region: r.item.district.region,
        talentArchetype,
        workingAgePopLakh: r.workingAgePopLakh,
        annualStemGradsK,
        annualItiTechsK,
        femaleLfpr2035Pct: localFemaleLfpr,
        stemRetentionPct: localRetention,
        skilledWageRsMonth,
        metroCostArbitragePct: arbitrageLocal,
        talentReadinessScore,
        projectedFormalJobs10YrK,
        humanCapitalGsdpUpliftCr,
        bestMatchedSectorId,
      };
    })
    .sort((a, b) => b.talentReadinessScore - a.talentReadinessScore);

  const avgTalentReadinessScore = Number(
    (districts.reduce((s, d) => s + d.talentReadinessScore, 0) / districts.length).toFixed(1)
  );
  const avgMetroWageArbitragePct = Number(
    (districts.reduce((s, d) => s + d.metroCostArbitragePct, 0) / districts.length).toFixed(1)
  );
  const cumulativeGsdpDividendLakhCr = Number((cumulativeGsdpDividendCr / 100_000).toFixed(2));
  // 10-year cumulative state skilling budget vs 10-year incremental tax (~6.5% of GSDP dividend)
  const tenYearBudgetCr = skillingBudgetCrYr * 10;
  const skillingFiscalRoiMultiple = Number(
    ((cumulativeGsdpDividendCr * 0.068) / Math.max(1, tenYearBudgetCr)).toFixed(2)
  );

  let dividendStatus: WorkforceDividendResult['dividendStatus'] = 'Moderate Skill Catch-Up';
  if (lastYr.femaleLfprPct >= 46 && lastYr.stemRetentionRatePct >= 62) {
    dividendStatus = 'High Demographic Dividend';
  } else if (lastYr.femaleLfprPct < 40 || lastYr.stemRetentionRatePct < 48) {
    dividendStatus = 'Out-Migration Drag';
  }

  const focusDistrict =
    districts.find((d) => d.districtId === rawInput.focusDistrictId) ?? districts[0];

  return {
    preset,
    presetLabel: spec.label,
    targetFemaleLfprPct,
    annualUpskillingLakh,
    stemRetentionBoostPct,
    itGccWageArbitragePct,
    skillingBudgetCrYr,
    baselineWorkingAgeLakh,
    femaleLfpr2025Pct,
    femaleLfpr2035Pct: lastYr.femaleLfprPct,
    stemRetention2035Pct: lastYr.stemRetentionRatePct,
    totalFormalJobs10YrLakh: lastYr.cumulativeFormalJobsLakh,
    annualGsdpDividend2035Cr: Math.round(lastYr.annualGsdpDividendKCr * 1000),
    cumulativeGsdpDividendLakhCr,
    skillingFiscalRoiMultiple,
    avgTalentReadinessScore,
    avgMetroWageArbitragePct,
    dividendStatus,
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

export function workforceDividendToCsv(res: WorkforceDividendResult): string {
  const header = [
    'District',
    'Region',
    'Talent Archetype',
    'Working Age Pop (Lakhs)',
    'Annual STEM Grads (k)',
    'Annual ITI & Techs (k)',
    '2035 Female LFPR (%)',
    'STEM Retention (%)',
    'Skilled Wage (INR/mo)',
    'Metro Cost Arbitrage (%)',
    'Talent Readiness Score',
    '10-Yr Formal Jobs (k)',
    'Human Capital GSDP Uplift (INR Cr)',
    'Best Matched Sector',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.talentArchetype,
    d.workingAgePopLakh,
    d.annualStemGradsK,
    d.annualItiTechsK,
    d.femaleLfpr2035Pct,
    d.stemRetentionPct,
    d.skilledWageRsMonth,
    d.metroCostArbitragePct,
    d.talentReadinessScore,
    d.projectedFormalJobs10YrK,
    d.humanCapitalGsdpUpliftCr,
    d.bestMatchedSectorId,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}
