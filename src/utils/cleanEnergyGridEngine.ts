import type { ComputedDistrictAnalytics } from '../types/economic';

export type CleanEnergyPresetId =
  | 'baseline_grid'
  | 'rayalaseema_psp_hub'
  | 'kakinada_vizag_green_h2'
  | 'net_zero_industrial_2035';

export interface CleanEnergySimulationInput {
  preset?: CleanEnergyPresetId;
  solarWindTargetGw?: number;
  pumpedHydroGw?: number;
  electrolyzerGw?: number;
  transmissionCapexKCr?: number;
  carbonPriceUsdPerTonne?: number;
  focusDistrictId?: string;
}

export interface CleanEnergyPresetSpec {
  id: CleanEnergyPresetId;
  label: string;
  shortLabel: string;
  description: string;
  solarWindTargetGw: number;
  pumpedHydroGw: number;
  electrolyzerGw: number;
  transmissionCapexKCr: number;
  carbonPriceUsdPerTonne: number;
}

export const CLEAN_ENERGY_PRESETS: Record<CleanEnergyPresetId, CleanEnergyPresetSpec> = {
  baseline_grid: {
    id: 'baseline_grid',
    label: 'Thermal-Heavy Baseline Grid (2025–2035)',
    shortLabel: 'Baseline Grid',
    description: 'Modest 22 GW solar/wind expansion, 3.5 GW pumped-hydro storage, and limited 1.0 GW electrolysis pilots.',
    solarWindTargetGw: 22,
    pumpedHydroGw: 3.5,
    electrolyzerGw: 1.0,
    transmissionCapexKCr: 10,
    carbonPriceUsdPerTonne: 20,
  },
  rayalaseema_psp_hub: {
    id: 'rayalaseema_psp_hub',
    label: 'Rayalaseema Solar, Wind & Pumped-Hydro Hub',
    shortLabel: 'Rayalaseema PSP',
    description: 'Scales 48 GW solar/wind paired with 14 GW off-stream pumped-hydro storage (Pinnapuram/Gandikota/Owk) for 24/7 dispatchable power.',
    solarWindTargetGw: 48,
    pumpedHydroGw: 14.0,
    electrolyzerGw: 2.5,
    transmissionCapexKCr: 24,
    carbonPriceUsdPerTonne: 45,
  },
  kakinada_vizag_green_h2: {
    id: 'kakinada_vizag_green_h2',
    label: 'Kakinada–Vizag Green Hydrogen & Ammonia Corridor',
    shortLabel: 'Green H2 Ports',
    description: 'Combines 64 GW renewables, 16.5 GW storage, and 8.5 GW port-adjacent electrolyzers targeting EU/Japan green ammonia exports.',
    solarWindTargetGw: 64,
    pumpedHydroGw: 16.5,
    electrolyzerGw: 8.5,
    transmissionCapexKCr: 34,
    carbonPriceUsdPerTonne: 65,
  },
  net_zero_industrial_2035: {
    id: 'net_zero_industrial_2035',
    label: 'AP Clean Energy 4.0 Max Decarbonization (2035)',
    shortLabel: 'Clean Energy 4.0',
    description: 'Full AP Clean Energy Policy 4.0 rollout: 80 GW RE, 20 GW PSP, 11 GW Green H2, sub-$1.8/kg LCOH, and deep industrial shock insulation.',
    solarWindTargetGw: 80,
    pumpedHydroGw: 20.0,
    electrolyzerGw: 11.0,
    transmissionCapexKCr: 42,
    carbonPriceUsdPerTonne: 85,
  },
};

export interface CleanEnergyYearlyPoint {
  year: number;
  totalDemandTwh: number;
  renewableGenTwh: number;
  thermalGenTwh: number;
  reSharePct: number;
  curtailmentPct: number;
  industrialTariffRsKwh: number;
  annualCo2eAbatedMt: number;
  greenH2Kt: number;
}

export interface DistrictCleanEnergyRow {
  districtId: string;
  districtName: string;
  region: string;
  archetype: 'Solar-Wind-PSP Core' | 'Green H2 Port Hub' | 'Industrial Decarb Zone' | 'Distributed Agro-Solar';
  solarWindGw: number;
  pumpedHydroGw: number;
  electrolyzerMw: number;
  cleanEnergyCapexCr: number;
  polCeWaiverCr: number;
  annualCo2eAbatedKt: number;
  industrialTariffSavingsCr: number;
  energyShockShieldPct: number;
  cleanJobsEstimated: number;
}

export interface CleanEnergyGridResult {
  preset: CleanEnergyPresetId;
  presetLabel: string;
  solarWindTargetGw: number;
  pumpedHydroGw: number;
  electrolyzerGw: number;
  transmissionCapexKCr: number;
  carbonPriceUsdPerTonne: number;
  // Executive KPIs (2035 horizon)
  reShare2025Pct: number;
  reShare2035Pct: number;
  curtailment2035Pct: number;
  industrialTariff2025RsKwh: number;
  industrialTariff2035RsKwh: number;
  tariffReductionPct: number;
  lcohUsdPerKg: number;
  greenH2OutputKtYr: number;
  greenAmmoniaMmtpa: number;
  greenExportValueCrYr: number;
  annualCo2eAbated2035Mt: number;
  cbamTariffSavingsCrYr: number;
  totalCleanCapexLakhCr: number;
  totalPolCeWaiverCr: number;
  estimatedCleanJobs: number;
  energyShockShieldPct: number;
  gridReadinessStatus: 'Dispatchable Export Leader' | 'Balanced Transition' | 'Curtailment / Thermal Risk';
  yearlyTrajectory: CleanEnergyYearlyPoint[];
  districts: DistrictCleanEnergyRow[];
  focusDistrict: DistrictCleanEnergyRow;
}

const RAYALASEEMA_SOLAR_PSP_WEIGHTS: Record<string, { re: number; psp: number }> = {
  anantapur: { re: 12.5, psp: 11.0 },
  kurnool: { re: 12.0, psp: 15.5 },
  'sri-sathya-sai': { re: 11.2, psp: 12.0 },
  'ysr-kadapa': { re: 10.5, psp: 14.5 },
  nandyal: { re: 9.8, psp: 14.0 },
  annamayya: { re: 7.4, psp: 9.5 },
  prakasam: { re: 6.5, psp: 5.5 },
  chittoor: { re: 4.2, psp: 4.0 },
  tirupati: { re: 3.6, psp: 2.5 },
  palnadu: { re: 4.5, psp: 3.5 },
  'alluri-sitharama-raju': { re: 1.8, psp: 5.0 },
};

const GREEN_H2_PORT_WEIGHTS: Record<string, number> = {
  kakinada: 28.0,
  visakhapatnam: 24.0,
  anakapalli: 13.0,
  nellore: 12.5,
  krishna: 7.5,
  tirupati: 6.0,
  'east-godavari': 3.5,
  guntur: 2.0,
  ntr: 1.5,
};

export function simulateCleanEnergyGrid(
  analytics: ComputedDistrictAnalytics[],
  rawInput: CleanEnergySimulationInput = {}
): CleanEnergyGridResult {
  const preset: CleanEnergyPresetId = rawInput.preset ?? 'kakinada_vizag_green_h2';
  const spec = CLEAN_ENERGY_PRESETS[preset];

  const solarWindTargetGw = Number(
    Math.max(15, Math.min(85, rawInput.solarWindTargetGw ?? spec.solarWindTargetGw)).toFixed(1)
  );
  const pumpedHydroGw = Number(
    Math.max(2, Math.min(22, rawInput.pumpedHydroGw ?? spec.pumpedHydroGw)).toFixed(1)
  );
  const electrolyzerGw = Number(
    Math.max(0.5, Math.min(12, rawInput.electrolyzerGw ?? spec.electrolyzerGw)).toFixed(1)
  );
  const transmissionCapexKCr = Number(
    Math.max(5, Math.min(45, rawInput.transmissionCapexKCr ?? spec.transmissionCapexKCr)).toFixed(1)
  );
  const carbonPriceUsdPerTonne = Number(
    Math.max(10, Math.min(95, rawInput.carbonPriceUsdPerTonne ?? spec.carbonPriceUsdPerTonne)).toFixed(0)
  );

  // Step 1: Compute 2025-2035 annual AP grid trajectory (11 points)
  const baseDemand2025Twh = 76.0;
  const baseReGen2025Twh = 23.2; // ~30.5% baseline RE share
  const tariff2025 = 7.45; // ₹/kWh blended industrial HT tariff

  // Storage & transmission adequacy controls curtailment
  const storageRatio = pumpedHydroGw / Math.max(1, solarWindTargetGw);
  const txAdequacy = transmissionCapexKCr / Math.max(1, solarWindTargetGw * 0.45);
  const targetCurtailmentPct = Number(
    Math.max(
      1.8,
      Math.min(18.5, 13.5 - storageRatio * 34.0 - Math.min(1.4, txAdequacy) * 4.2)
    ).toFixed(2)
  );

  const yearlyTrajectory: CleanEnergyYearlyPoint[] = [];

  for (let idx = 0; idx <= 10; idx++) {
    const year = 2025 + idx;
    const progress = idx / 10;
    // S-curve capacity commissioning ramp
    const ramp = Math.pow(progress, 1.12);

    const activeSwGw = 10.2 + (solarWindTargetGw - 10.2) * ramp;
    const activeElecGw = 0.25 + (electrolyzerGw - 0.25) * Math.pow(progress, 1.35);

    // Core grid demand grows 6.2%/yr + green hydrogen electrolyzer electricity load (~4.6 TWh/GW/yr at 52% CF)
    const coreDemandTwh = baseDemand2025Twh * Math.pow(1.062, idx);
    const h2DemandTwh = activeElecGw * 4.65;
    const totalDemandTwh = coreDemandTwh + h2DemandTwh;

    // Curtailment transitions smoothly from 5.8% in 2025 toward targetCurtailmentPct in 2035
    const curtailmentPct = Number((5.8 + (targetCurtailmentPct - 5.8) * ramp).toFixed(2));

    // Blended Solar+Wind CUF ~26.8% (~2.35 TWh/GW/yr) minus curtailment
    const grossReTwh = baseReGen2025Twh + (activeSwGw - 10.2) * 2.35;
    const usableReTwh = Math.min(totalDemandTwh * 0.91, grossReTwh * (1 - curtailmentPct / 100));
    const thermalGenTwh = Math.max(totalDemandTwh * 0.09, totalDemandTwh - usableReTwh);
    const reSharePct = Number(((usableReTwh / totalDemandTwh) * 100).toFixed(1));

    // Blended industrial tariff drops as dispatchable RE+PSP displaces ₹8.6/kWh marginal coal peaking
    const reGainFromBase = Math.max(0, reSharePct - 30.5);
    const pspEfficiencyBonus = Math.min(0.45, storageRatio * 1.4);
    const curtailmentPenalty = Math.max(0, (curtailmentPct - 4.0) * 0.045);
    const industrialTariffRsKwh = Number(
      Math.max(
        5.15,
        Math.min(7.9, tariff2025 - reGainFromBase * 0.032 - pspEfficiencyBonus * ramp + curtailmentPenalty)
      ).toFixed(2)
    );

    // Emission factor displaced: 0.79 kg CO2e/kWh => 0.79 MT per TWh
    const annualCo2eAbatedMt = Number((usableReTwh * 0.79).toFixed(2));
    // Green Hydrogen output: ~1 kg H2 per 52 kWh => ~89 kt/GW/yr at 52% CF
    const greenH2Kt = Math.round(activeElecGw * 89.0);

    yearlyTrajectory.push({
      year,
      totalDemandTwh: Number(totalDemandTwh.toFixed(1)),
      renewableGenTwh: Number(usableReTwh.toFixed(1)),
      thermalGenTwh: Number(thermalGenTwh.toFixed(1)),
      reSharePct,
      curtailmentPct,
      industrialTariffRsKwh,
      annualCo2eAbatedMt,
      greenH2Kt,
    });
  }

  const firstYr = yearlyTrajectory[0];
  const lastYr = yearlyTrajectory[yearlyTrajectory.length - 1];

  // Step 2: Green Hydrogen & Green Ammonia Export Economics (2035)
  // LCOH ($/kg): improves with lower RE tariff, electrolyzer scale, PSP firming, and POL-CE-2024 wheeling waivers
  const scaleDiscount = Math.min(0.75, Math.log1p(electrolyzerGw) * 0.29);
  const tariffComponent = (lastYr.industrialTariffRsKwh / 84) * 28.5; // power input cost (~$1.7-$2.5/kg before waiver)
  const polCeWaiverDiscount = 0.28 + Math.min(0.22, storageRatio * 0.65);
  const lcohUsdPerKg = Number(
    Math.max(1.55, Math.min(3.85, 1.48 + tariffComponent - scaleDiscount - polCeWaiverDiscount)).toFixed(2)
  );

  const greenH2OutputKtYr = lastYr.greenH2Kt;
  // ~5.6 tonnes Green Ammonia per tonne Green H2
  const greenAmmoniaMmtpa = Number(((greenH2OutputKtYr * 5.6) / 1000).toFixed(2));
  // Export benchmark ~$680/tonne NH3 at ₹84/USD => ~₹5,712 Cr per MMTPA
  const greenExportValueCrYr = Math.round(greenAmmoniaMmtpa * 5712);

  // CBAM / Carbon border savings on AP steel, cement, pharma & green ammonia exports
  // ~35% of state industrial abated emissions eligible for CBAM / carbon credit monetization
  const cbamTariffSavingsCrYr = Math.round(
    lastYr.annualCo2eAbatedMt * 0.35 * carbonPriceUsdPerTonne * 84 / 10 // MT * $/t * 84 = ₹ Cr * 100 -> /10 keeps conservative export share
  );

  // Total 10-year Capex (INR Lakh Cr): Solar/Wind ₹4.8k Cr/GW + PSP ₹5.2k Cr/GW + Electrolyzer ₹6.5k Cr/GW + Tx
  const totalCapexCr =
    solarWindTargetGw * 4800 +
    pumpedHydroGw * 5200 +
    electrolyzerGw * 6500 +
    transmissionCapexKCr * 1000;
  const totalCleanCapexLakhCr = Number((totalCapexCr / 100_000).toFixed(2));

  // AP Clean Energy Policy 4.0 (POL-CE-2024) transmission/electricity duty/SGST incentive value (~7.8% of capex)
  const totalPolCeWaiverCr = Math.round(totalCapexCr * 0.078);

  // Energy-shock insulation shield (used for closed-loop handoff to Shock Stress Lab!)
  const reContribution = Math.max(0, lastYr.reSharePct - 25) * 0.72;
  const pspContribution = Math.min(20, storageRatio * 68);
  const curtailmentDrag = Math.max(0, (lastYr.curtailmentPct - 4) * 1.1);
  const energyShockShieldPct = Number(
    Math.max(12, Math.min(68, reContribution + pspContribution - curtailmentDrag)).toFixed(1)
  );

  let gridReadinessStatus: CleanEnergyGridResult['gridReadinessStatus'] = 'Balanced Transition';
  if (lastYr.reSharePct >= 68 && lastYr.curtailmentPct <= 5.5 && lcohUsdPerKg <= 2.2) {
    gridReadinessStatus = 'Dispatchable Export Leader';
  } else if (lastYr.reSharePct < 45 || lastYr.curtailmentPct > 10.5) {
    gridReadinessStatus = 'Curtailment / Thermal Risk';
  }

  // Step 3: Allocate across all 26 districts conserving statewide GW targets
  const rawWeights = analytics.map((a) => {
    const id = a.district.id;
    const presetW = RAYALASEEMA_SOLAR_PSP_WEIGHTS[id];
    const reW = presetW ? presetW.re : 1.1 + (a.district.areaSqKm / 12_000) * 1.6;
    const pspW = presetW ? presetW.psp : 0.18;
    const h2W = GREEN_H2_PORT_WEIGHTS[id] ?? 0.12;
    const indLoadW = (a.district.gddpCurrentCr * (a.district.industrySharePct / 100)) / 10_000;
    return { item: a, reW, pspW, h2W, indLoadW };
  });

  const sumReW = rawWeights.reduce((s, r) => s + r.reW, 0);
  const sumPspW = rawWeights.reduce((s, r) => s + r.pspW, 0);
  const sumH2W = rawWeights.reduce((s, r) => s + r.h2W, 0);
  const sumIndW = rawWeights.reduce((s, r) => s + r.indLoadW, 0);

  const tariffDeltaRs = Math.max(0, tariff2025 - lastYr.industrialTariffRsKwh);
  const totalIndustrialSavingsCr = Math.round(lastYr.totalDemandTwh * 0.44 * tariffDeltaRs * 100);

  const districts: DistrictCleanEnergyRow[] = rawWeights
    .map((r) => {
      const id = r.item.district.id;
      const dSolarWindGw = Number(((r.reW / sumReW) * solarWindTargetGw).toFixed(2));
      const dPspGw = Number(((r.pspW / sumPspW) * pumpedHydroGw).toFixed(2));
      const dElecMw = Math.round((r.h2W / sumH2W) * electrolyzerGw * 1000);

      const dCapexCr = Math.round(
        dSolarWindGw * 4800 +
          dPspGw * 5200 +
          (dElecMw / 1000) * 6500 +
          (r.reW / sumReW) * transmissionCapexKCr * 1000
      );
      const dWaiverCr = Math.round(dCapexCr * 0.078);
      const dCo2Kt = Math.round((r.reW / sumReW) * lastYr.annualCo2eAbatedMt * 1000);
      const dTariffSavingsCr = Math.round((r.indLoadW / sumIndW) * totalIndustrialSavingsCr);
      const dJobs = Math.round(dSolarWindGw * 1650 + dPspGw * 2200 + dElecMw * 4.2);

      const localBoost = (r.reW / sumReW) * 45 + (r.pspW / sumPspW) * 35;
      const dShieldPct = Number(
        Math.max(10, Math.min(78, energyShockShieldPct * 0.85 + localBoost)).toFixed(1)
      );

      let archetype: DistrictCleanEnergyRow['archetype'] = 'Distributed Agro-Solar';
      if (GREEN_H2_PORT_WEIGHTS[id] && GREEN_H2_PORT_WEIGHTS[id] >= 6.0) {
        archetype = 'Green H2 Port Hub';
      } else if (RAYALASEEMA_SOLAR_PSP_WEIGHTS[id] && RAYALASEEMA_SOLAR_PSP_WEIGHTS[id].re >= 6.0) {
        archetype = 'Solar-Wind-PSP Core';
      } else if (r.item.district.industrySharePct >= 26) {
        archetype = 'Industrial Decarb Zone';
      }

      return {
        districtId: id,
        districtName: r.item.district.name,
        region: r.item.district.region,
        archetype,
        solarWindGw: dSolarWindGw,
        pumpedHydroGw: dPspGw,
        electrolyzerMw: dElecMw,
        cleanEnergyCapexCr: dCapexCr,
        polCeWaiverCr: dWaiverCr,
        annualCo2eAbatedKt: dCo2Kt,
        industrialTariffSavingsCr: dTariffSavingsCr,
        energyShockShieldPct: dShieldPct,
        cleanJobsEstimated: dJobs,
      };
    })
    .sort((a, b) => b.cleanEnergyCapexCr - a.cleanEnergyCapexCr);

  const estimatedCleanJobs = districts.reduce((s, d) => s + d.cleanJobsEstimated, 0);
  const tariffReductionPct = Number(
    (((firstYr.industrialTariffRsKwh - lastYr.industrialTariffRsKwh) / firstYr.industrialTariffRsKwh) * 100).toFixed(1)
  );
  const focusDistrict =
    districts.find((d) => d.districtId === rawInput.focusDistrictId) ?? districts[0];

  return {
    preset,
    presetLabel: spec.label,
    solarWindTargetGw,
    pumpedHydroGw,
    electrolyzerGw,
    transmissionCapexKCr,
    carbonPriceUsdPerTonne,
    reShare2025Pct: firstYr.reSharePct,
    reShare2035Pct: lastYr.reSharePct,
    curtailment2035Pct: lastYr.curtailmentPct,
    industrialTariff2025RsKwh: firstYr.industrialTariffRsKwh,
    industrialTariff2035RsKwh: lastYr.industrialTariffRsKwh,
    tariffReductionPct,
    lcohUsdPerKg,
    greenH2OutputKtYr,
    greenAmmoniaMmtpa,
    greenExportValueCrYr,
    annualCo2eAbated2035Mt: lastYr.annualCo2eAbatedMt,
    cbamTariffSavingsCrYr,
    totalCleanCapexLakhCr,
    totalPolCeWaiverCr,
    estimatedCleanJobs,
    energyShockShieldPct,
    gridReadinessStatus,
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

export function cleanEnergyGridToCsv(res: CleanEnergyGridResult): string {
  const header = [
    'District',
    'Region',
    'Clean Energy Archetype',
    'Solar & Wind Capacity (GW)',
    'Pumped-Hydro Storage (GW)',
    'Green H2 Electrolyzer (MW)',
    'Clean Energy Capex (INR Cr)',
    'POL-CE-2024 Waiver Value (INR Cr)',
    'Annual CO2e Abated (kt)',
    'Industrial Tariff Savings (INR Cr/yr)',
    'Energy Shock Shield (%)',
    'Estimated Clean Jobs',
  ];

  const rows = res.districts.map((d) => [
    d.districtName,
    d.region,
    d.archetype,
    d.solarWindGw,
    d.pumpedHydroGw,
    d.electrolyzerMw,
    d.cleanEnergyCapexCr,
    d.polCeWaiverCr,
    d.annualCo2eAbatedKt,
    d.industrialTariffSavingsCr,
    d.energyShockShieldPct,
    d.cleanJobsEstimated,
  ]);

  return [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
}
