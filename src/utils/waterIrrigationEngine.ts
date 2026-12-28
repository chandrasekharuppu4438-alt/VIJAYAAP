import type { ComputedDistrictAnalytics } from '../types/economic';

export type WaterIrrigationPresetId =
  | 'baseline_canal'
  | 'polavaram_interlinking'
  | 'rayalaseema_micro_horticulture'
  | 'climate_resilient_basin_2035';

export type RiverBasinName =
  | 'Godavari Delta & Polavaram'
  | 'Krishna–Guntur Basin'
  | 'Penna & Rayalaseema Lift'
  | 'North Coastal Vamsadhara–Nagavali';

export interface WaterIrrigationInput {
  preset?: WaterIrrigationPresetId;
  polavaramCompletionPct?: number;
  godavariPennaDiversionTmc?: number;
  microIrrigationCoveragePct?: number;
  horticultureShiftPct?: number;
  monsoonAnomalyPct?: number;
  focusDistrictId?: string;
}

export interface WaterPresetSpec {
  id: WaterIrrigationPresetId;
  label: string;
  shortLabel: string;
  description: string;
  polavaramCompletionPct: number;
  godavariPennaDiversionTmc: number;
  microIrrigationCoveragePct: number;
  horticultureShiftPct: number;
  monsoonAnomalyPct: number;
}

export const WATER_IRRIGATION_PRESETS: Record<WaterIrrigationPresetId, WaterPresetSpec> = {
  baseline_canal: {
    id: 'baseline_canal',
    label: 'Status Quo Canal & Groundwater Baseline (2025–2035)',
    shortLabel: 'Baseline Canal',
    description: 'Slow Polavaram phase-in (62%), 45 TMCft southward transfer, 32% micro-irrigation, and heavy paddy groundwater draw.',
    polavaramCompletionPct: 62,
    godavariPennaDiversionTmc: 45,
    microIrrigationCoveragePct: 32,
    horticultureShiftPct: 12,
    monsoonAnomalyPct: 0,
  },
  polavaram_interlinking: {
    id: 'polavaram_interlinking',
    label: 'Polavaram + Godavari–Krishna–Penna Interlinking',
    shortLabel: 'Polavaram Link',
    description: 'Full Polavaram storage commissioning (100%) with 165 TMCft inter-basin floodwater transfer to Krishna, Veligonda, and Penna.',
    polavaramCompletionPct: 100,
    godavariPennaDiversionTmc: 165,
    microIrrigationCoveragePct: 52,
    horticultureShiftPct: 22,
    monsoonAnomalyPct: 0,
  },
  rayalaseema_micro_horticulture: {
    id: 'rayalaseema_micro_horticulture',
    label: 'Rayalaseema Micro-Irrigation & Horticulture Shift',
    shortLabel: 'Drip & Horti Hub',
    description: 'Scales 72% drip/sprinkler coverage and 36% shift from paddy to banana, mango, pomegranate, chilli, and oil palm.',
    polavaramCompletionPct: 92,
    godavariPennaDiversionTmc: 140,
    microIrrigationCoveragePct: 72,
    horticultureShiftPct: 36,
    monsoonAnomalyPct: -5,
  },
  climate_resilient_basin_2035: {
    id: 'climate_resilient_basin_2035',
    label: 'Drought-Proof AP Basin Security (2035 Target)',
    shortLabel: 'Climate-Resilient',
    description: 'Combines 100% Polavaram, 200 TMCft interlinking, 78% micro-irrigation, and 40% high-value diversification even under -10% monsoon stress.',
    polavaramCompletionPct: 100,
    godavariPennaDiversionTmc: 200,
    microIrrigationCoveragePct: 78,
    horticultureShiftPct: 40,
    monsoonAnomalyPct: -10,
  },
};

export interface WaterYearlyPoint {
  year: number;
  securedWaterTmc: number;
  microIrrigationPct: number;
  groundwaterExtractionPct: number;
  agriHortiGvaKCr: number;
  farmIncomeLakhPerHa: number;
  droughtSafeAreaPct: number;
}

export interface BasinSummaryRow {
  basin: RiverBasinName;
  districtCount: number;
  securedWaterTmc: number;
  avgGroundwaterStagePct: number;
  agriGvaUpliftCr: number;
  avgDroughtResilience: number;
}

export interface DistrictWaterRow {
  districtId: string;
  districtName: string;
  region: string;
  basin: RiverBasinName;
  baselineIrrigatedPct: number;
  projected2035IrrigatedPct: number;
  waterSecuredTmc: number;
  microIrrigationPct: number;
  groundwaterStagePct: number;
  farmIncomeLakhPerHa: number;
  agriGvaUpliftCr: number;
  droughtResilienceScore: number;
  flagshipCropCluster: string;
}

export interface WaterIrrigationResult {
  preset: WaterIrrigationPresetId;
  presetLabel: string;
  polavaramCompletionPct: number;
  godavariPennaDiversionTmc: number;
  microIrrigationCoveragePct: number;
  horticultureShiftPct: number;
  monsoonAnomalyPct: number;
  // Executive KPIs
  totalWaterSecuredTmc: number;
  microWaterSavedTmc: number;
  groundwaterStage2025Pct: number;
  groundwaterStage2035Pct: number;
  agriGvaUplift2035Cr: number;
  avgFarmIncome2035LakhHa: number;
  farmIncomeGainPct: number;
  droughtSafeCroppedAreaPct: number;
  basinSecurityStatus: 'Water-Secure & Drought-Proof' | 'Transitional — Canal Dependent' | 'Groundwater Stress Alert';
  yearlyTrajectory: WaterYearlyPoint[];
  basinSummary: BasinSummaryRow[];
  districts: DistrictWaterRow[];
  focusDistrict: DistrictWaterRow;
}

const DISTRICT_BASIN_MAP: Record<string, { basin: RiverBasinName; crop: string; gwBase: number }> = {
  srikakulam: { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Paddy · Cashew · Coconut', gwBase: 44 },
  vizianagaram: { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Mango · Mesta · Pulses', gwBase: 49 },
  'parvathipuram-manyam': { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Organic Turmeric · Cashew · Millets', gwBase: 36 },
  'alluri-sitharama-raju': { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Araku Coffee · Pepper · Spices', gwBase: 31 },
  visakhapatnam: { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Peri-Urban Horti · Floriculture', gwBase: 58 },
  anakapalli: { basin: 'North Coastal Vamsadhara–Nagavali', crop: 'Sugarcane · Oil Palm · Vegetables', gwBase: 55 },
  kakinada: { basin: 'Godavari Delta & Polavaram', crop: 'Coconut · Oil Palm · Paddy', gwBase: 46 },
  'east-godavari': { basin: 'Godavari Delta & Polavaram', crop: 'Oil Palm · Banana · Floriculture', gwBase: 48 },
  'dr-b-r-ambedkar-konaseema': { basin: 'Godavari Delta & Polavaram', crop: 'Coconut · Cocoa · Aquaculture', gwBase: 42 },
  eluru: { basin: 'Godavari Delta & Polavaram', crop: 'Oil Palm · Maize · Aquaculture', gwBase: 52 },
  'west-godavari': { basin: 'Godavari Delta & Polavaram', crop: 'Paddy · Aquaculture · Coconut', gwBase: 45 },
  ntr: { basin: 'Krishna–Guntur Basin', crop: 'Mango · Subabul · Vegetables', gwBase: 56 },
  krishna: { basin: 'Krishna–Guntur Basin', crop: 'Paddy · Pulses · Aquaculture', gwBase: 47 },
  guntur: { basin: 'Krishna–Guntur Basin', crop: 'Guntur Chilli · Cotton · Turmeric', gwBase: 61 },
  palnadu: { basin: 'Krishna–Guntur Basin', crop: 'Chilli · Cotton · Red Gram', gwBase: 67 },
  bapatla: { basin: 'Krishna–Guntur Basin', crop: 'Paddy · Black Gram · Cashew', gwBase: 53 },
  prakasam: { basin: 'Krishna–Guntur Basin', crop: 'Chilli · Tobacco · Sweet Lime', gwBase: 71 },
  nellore: { basin: 'Penna & Rayalaseema Lift', crop: 'Paddy · Acid Lime · Aquaculture', gwBase: 54 },
  tirupati: { basin: 'Penna & Rayalaseema Lift', crop: 'Mango · Groundnut · Sugarcane', gwBase: 66 },
  chittoor: { basin: 'Penna & Rayalaseema Lift', crop: 'Totapuri Mango · Tomato · Dairy Fodder', gwBase: 74 },
  annamayya: { basin: 'Penna & Rayalaseema Lift', crop: 'Tomato · Mango · Papaya', gwBase: 79 },
  'ysr-kadapa': { basin: 'Penna & Rayalaseema Lift', crop: 'Banana · Sweet Orange · Turmeric', gwBase: 76 },
  nandyal: { basin: 'Penna & Rayalaseema Lift', crop: 'Banana · Cotton · Bengal Gram', gwBase: 68 },
  kurnool: { basin: 'Penna & Rayalaseema Lift', crop: 'Onion · Cotton · Groundnut', gwBase: 72 },
  ananthapuramu: { basin: 'Penna & Rayalaseema Lift', crop: 'Sweet Orange · Pomegranate · Groundnut', gwBase: 84 },
  'sri-sathya-sai': { basin: 'Penna & Rayalaseema Lift', crop: 'Pomegranate · Sericulture · Millets', gwBase: 82 },
};

export function simulateWaterIrrigationBasin(
  analytics: ComputedDistrictAnalytics[],
  rawInput: WaterIrrigationInput = {}
): WaterIrrigationResult {
  const preset: WaterIrrigationPresetId = rawInput.preset ?? 'polavaram_interlinking';
  const spec = WATER_IRRIGATION_PRESETS[preset];

  const polavaramCompletionPct = Number(
    Math.max(40, Math.min(100, rawInput.polavaramCompletionPct ?? spec.polavaramCompletionPct)).toFixed(0)
  );
  const godavariPennaDiversionTmc = Number(
    Math.max(20, Math.min(220, rawInput.godavariPennaDiversionTmc ?? spec.godavariPennaDiversionTmc)).toFixed(0)
  );
  const microIrrigationCoveragePct = Number(
    Math.max(25, Math.min(82, rawInput.microIrrigationCoveragePct ?? spec.microIrrigationCoveragePct)).toFixed(0)
  );
  const horticultureShiftPct = Number(
    Math.max(8, Math.min(45, rawInput.horticultureShiftPct ?? spec.horticultureShiftPct)).toFixed(0)
  );
  const monsoonAnomalyPct = Number(
    Math.max(-30, Math.min(15, rawInput.monsoonAnomalyPct ?? spec.monsoonAnomalyPct)).toFixed(0)
  );

  // Baseline statewide Agri GVA (₹ Cr)
  const baselineAgriGvaCr = analytics.reduce(
    (s, a) => s + a.district.gddpCurrentCr * (a.district.agricultureSharePct / 100),
    0
  );

  // Total surface water secured (Polavaram 194 TMC live/utilizable + inter-basin diversion + micro water savings)
  const polavaramTmc = (polavaramCompletionPct / 100) * 194;
  const microWaterSavedTmc = Number(((microIrrigationCoveragePct - 20) * 1.45).toFixed(1));
  const monsoonFactor = 1 + monsoonAnomalyPct / 100;
  const totalWaterSecuredTmc = Number(
    Math.max(95, (polavaramTmc + godavariPennaDiversionTmc * 0.72 + microWaterSavedTmc) * (0.72 + 0.28 * monsoonFactor)).toFixed(1)
  );

  // Step 1: 2025-2035 Statewide Trajectory (11 points)
  const gw2025Pct = 61.5;
  const baseFarmIncome2025 = 1.42; // ₹ Lakh/ha baseline net value
  const yearlyTrajectory: WaterYearlyPoint[] = [];

  for (let idx = 0; idx <= 10; idx++) {
    const year = 2025 + idx;
    const progress = idx / 10;
    const ramp = Math.pow(progress, 1.08);

    const activeSecuredTmc = Number((115 + (totalWaterSecuredTmc - 115) * ramp).toFixed(1));
    const activeMicroPct = Number((28 + (microIrrigationCoveragePct - 28) * ramp).toFixed(1));
    const activeHortiPct = 10 + (horticultureShiftPct - 10) * ramp;

    // Groundwater stage improves with surface water transfer + drip savings, worsens under drought
    const gwRelief = (activeMicroPct - 28) * 0.28 + (activeSecuredTmc - 115) * 0.045;
    const droughtStress = monsoonAnomalyPct < 0 ? Math.abs(monsoonAnomalyPct) * 0.42 * (1 - activeMicroPct / 140) : -monsoonAnomalyPct * 0.25;
    const groundwaterExtractionPct = Number(
      Math.max(36, Math.min(92, gw2025Pct - gwRelief + droughtStress)).toFixed(1)
    );

    // Farm income per hectare rises sharply with horticulture shift + reliable irrigation
    const yieldMultiplier =
      1 +
      ((activeHortiPct - 10) / 100) * 1.35 +
      ((activeMicroPct - 28) / 100) * 0.42 +
      ((activeSecuredTmc - 115) / 350) * 0.22;
    const droughtPenalty = monsoonAnomalyPct < 0 ? Math.abs(monsoonAnomalyPct) * 0.0065 * (1 - activeMicroPct / 115) : 0;
    const farmIncomeLakhPerHa = Number(
      (baseFarmIncome2025 * Math.pow(1.028, idx) * Math.max(0.75, yieldMultiplier - droughtPenalty)).toFixed(2)
    );

    const agriGvaCr = baselineAgriGvaCr * Math.pow(1.044, idx) * Math.max(0.8, yieldMultiplier - droughtPenalty);
    const droughtSafeAreaPct = Number(
      Math.max(
        42,
        Math.min(94, 51 + (activeMicroPct - 28) * 0.46 + (activeSecuredTmc - 115) * 0.08 + monsoonAnomalyPct * 0.22)
      ).toFixed(1)
    );

    yearlyTrajectory.push({
      year,
      securedWaterTmc: activeSecuredTmc,
      microIrrigationPct: activeMicroPct,
      groundwaterExtractionPct,
      agriHortiGvaKCr: Number((agriGvaCr / 1000).toFixed(1)),
      farmIncomeLakhPerHa,
      droughtSafeAreaPct,
    });
  }

  const lastYr = yearlyTrajectory[yearlyTrajectory.length - 1];
  const counterfactual2035GvaCr = baselineAgriGvaCr * Math.pow(1.044, 10);
  const agriGvaUplift2035Cr = Math.max(
    0,
    Math.round(lastYr.agriHortiGvaKCr * 1000 - counterfactual2035GvaCr)
  );

  // Step 2: 26-District Basin Allocation & Drought Resilience
  const rawDistricts = analytics.map((a) => {
    const meta = DISTRICT_BASIN_MAP[a.district.id] ?? {
      basin: 'Krishna–Guntur Basin' as RiverBasinName,
      crop: 'Paddy · Pulses · Horticulture',
      gwBase: 58,
    };
    const agriGva = a.district.gddpCurrentCr * (a.district.agricultureSharePct / 100);
    const isRayalaseema = meta.basin === 'Penna & Rayalaseema Lift';
    const isGodavari = meta.basin === 'Godavari Delta & Polavaram';
    const isKrishna = meta.basin === 'Krishna–Guntur Basin';

    const waterWeight = isRayalaseema
      ? 1.55 * (godavariPennaDiversionTmc / 120)
      : isGodavari
      ? 1.4 * (polavaramCompletionPct / 85)
      : isKrishna
      ? 1.15
      : 0.85;

    return {
      item: a,
      meta,
      agriGva,
      waterWeight: waterWeight * (0.6 + a.district.areaSqKm / 10_000),
      isRayalaseema,
    };
  });

  const sumWaterW = rawDistricts.reduce((s, r) => s + r.waterWeight, 0);
  const sumAgriGva = rawDistricts.reduce((s, r) => s + r.agriGva, 0);

  const districts: DistrictWaterRow[] = rawDistricts
    .map((r) => {
      const baseIrr = Number(r.item.district.irrigationCoveragePct.toFixed(1));
      const dWaterTmc = Number(((r.waterWeight / sumWaterW) * totalWaterSecuredTmc).toFixed(1));
      const localMicro = Number(
        Math.max(
          22,
          Math.min(90, microIrrigationCoveragePct + (r.isRayalaseema ? 8 : -3))
        ).toFixed(1)
      );
      const irrGain =
        (polavaramCompletionPct / 100) * (r.meta.basin === 'Godavari Delta & Polavaram' ? 10 : 5) +
        (r.isRayalaseema ? (godavariPennaDiversionTmc / 220) * 24 : (godavariPennaDiversionTmc / 220) * 8) +
        (localMicro - 28) * 0.18;
      const projIrr = Number(Math.max(baseIrr, Math.min(96, baseIrr + irrGain)).toFixed(1));

      const gwReduction = (localMicro - 25) * 0.32 + dWaterTmc * 0.42;
      const droughtGwPush = monsoonAnomalyPct < 0 ? Math.abs(monsoonAnomalyPct) * 0.35 : -monsoonAnomalyPct * 0.2;
      const gwStage = Number(
        Math.max(28, Math.min(95, r.meta.gwBase - gwReduction + droughtGwPush)).toFixed(1)
      );

      const hortiBonus = r.isRayalaseema ? 1.15 : 1.0;
      const dFarmIncome = Number(
        (lastYr.farmIncomeLakhPerHa * (0.86 + (projIrr / 100) * 0.26) * hortiBonus).toFixed(2)
      );

      const upliftShare = (r.agriGva / Math.max(1, sumAgriGva)) * 0.6 + (r.waterWeight / sumWaterW) * 0.4;
      const dAgriUpliftCr = Math.round(agriGvaUplift2035Cr * upliftShare);

      const droughtResilienceScore = Number(
        Math.max(
          28,
          Math.min(
            96,
            projIrr * 0.42 + localMicro * 0.32 + (100 - gwStage) * 0.32 + monsoonAnomalyPct * 0.25
          )
        ).toFixed(1)
      );

      return {
        districtId: r.item.district.id,
        districtName: r.item.district.name,
        region: r.item.district.region,
        basin: r.meta.basin,
        baselineIrrigatedPct: baseIrr,
        projected2035IrrigatedPct: projIrr,
        waterSecuredTmc: dWaterTmc,
        microIrrigationPct: localMicro,
        groundwaterStagePct: gwStage,
        farmIncomeLakhPerHa: dFarmIncome,
        agriGvaUpliftCr: dAgriUpliftCr,
        droughtResilienceScore,
        flagshipCropCluster: r.meta.crop,
      };
    })
    .sort((a, b) => b.agriGvaUpliftCr - a.agriGvaUpliftCr);

  // Step 3: Aggregate 4 River Basins
  const basinNames: RiverBasinName[] = [
    'Godavari Delta & Polavaram',
    'Krishna–Guntur Basin',
    'Penna & Rayalaseema Lift',
    'North Coastal Vamsadhara–Nagavali',
  ];

  const basinSummary: BasinSummaryRow[] = basinNames.map((basin) => {
    const rows = districts.filter((d) => d.basin === basin);
    const n = Math.max(1, rows.length);
    return {
      basin,
      districtCount: rows.length,
      securedWaterTmc: Number(rows.reduce((s, d) => s + d.waterSecuredTmc, 0).toFixed(1)),
      avgGroundwaterStagePct: Number(
        (rows.reduce((s, d) => s + d.groundwaterStagePct, 0) / n).toFixed(1)
      ),
      agriGvaUpliftCr: rows.reduce((s, d) => s + d.agriGvaUpliftCr, 0),
      avgDroughtResilience: Number(
        (rows.reduce((s, d) => s + d.droughtResilienceScore, 0) / n).toFixed(1)
      ),
    };
  });

  let basinSecurityStatus: WaterIrrigationResult['basinSecurityStatus'] =
    'Transitional — Canal Dependent';
  if (lastYr.groundwaterExtractionPct <= 54 && lastYr.droughtSafeAreaPct >= 75) {
    basinSecurityStatus = 'Water-Secure & Drought-Proof';
  } else if (lastYr.groundwaterExtractionPct >= 66 || lastYr.droughtSafeAreaPct < 58) {
    basinSecurityStatus = 'Groundwater Stress Alert';
  }

  const farmIncomeGainPct = Number(
    (((lastYr.farmIncomeLakhPerHa - baseFarmIncome2025) / baseFarmIncome2025) * 100).toFixed(1)
  );
  const focusDistrict =
    districts.find((d) => d.districtId === rawInput.focusDistrictId) ?? districts[0];

  return {
    preset,
    presetLabel: spec.label,
    polavaramCompletionPct,
    godavariPennaDiversionTmc,
    microIrrigationCoveragePct,
    horticultureShiftPct,
    monsoonAnomalyPct,
    totalWaterSecuredTmc,
    microWaterSavedTmc,
    groundwaterStage2025Pct: gw2025Pct,
    groundwaterStage2035Pct: lastYr.groundwaterExtractionPct,
    agriGvaUplift2035Cr,
    avgFarmIncome2035LakhHa: lastYr.farmIncomeLakhPerHa,
    farmIncomeGainPct,
    droughtSafeCroppedAreaPct: lastYr.droughtSafeAreaPct,
    basinSecurityStatus,
    yearlyTrajectory,
    basinSummary,
    districts,
    focusDistrict,
  };
}

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function waterIrrigationToCsv(res: WaterIrrigationResult): string {
  const header = [
    'District',
    'Region',
    'River Basin',
    'Baseline Irrigated (%)',
    '2035 Irrigated (%)',
    'Water Secured (TMCft)',
    'Micro-Irrigation (%)',
    'Groundwater Stage (%)',
    'Farm Income (INR Lakh/ha)',
    '2035 Agri-Horti GVA Uplift (INR Cr)',
    'Drought Resilience Score',
    'Flagship Crop Cluster',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.basin,
    d.baselineIrrigatedPct,
    d.projected2035IrrigatedPct,
    d.waterSecuredTmc,
    d.microIrrigationPct,
    d.groundwaterStagePct,
    d.farmIncomeLakhPerHa,
    d.agriGvaUpliftCr,
    d.droughtResilienceScore,
    d.flagshipCropCluster,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}
