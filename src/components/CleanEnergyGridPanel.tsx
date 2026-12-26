import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Download,
  RotateCcw,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { formatInrCrore } from '../utils/analytics';
import {
  CLEAN_ENERGY_PRESETS,
  cleanEnergyGridToCsv,
  simulateCleanEnergyGrid,
  type CleanEnergyPresetId,
} from '../utils/cleanEnergyGridEngine';

interface CleanEnergyGridPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onApplyEnergyShield: (shieldPct: number, presetLabel: string) => void;
}

const PRESET_ORDER: CleanEnergyPresetId[] = [
  'baseline_grid',
  'rayalaseema_psp_hub',
  'kakinada_vizag_green_h2',
  'net_zero_industrial_2035',
];

export const CleanEnergyGridPanel: React.FC<CleanEnergyGridPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onApplyEnergyShield,
}) => {
  const [preset, setPreset] = useState<CleanEnergyPresetId>('kakinada_vizag_green_h2');
  const [solarWindTargetGw, setSolarWindTargetGw] = useState<number>(64);
  const [pumpedHydroGw, setPumpedHydroGw] = useState<number>(16.5);
  const [electrolyzerGw, setElectrolyzerGw] = useState<number>(8.5);
  const [transmissionCapexKCr, setTransmissionCapexKCr] = useState<number>(34);
  const [carbonPriceUsdPerTonne, setCarbonPriceUsdPerTonne] = useState<number>(65);
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const selectPreset = (next: CleanEnergyPresetId) => {
    const spec = CLEAN_ENERGY_PRESETS[next];
    setPreset(next);
    setSolarWindTargetGw(spec.solarWindTargetGw);
    setPumpedHydroGw(spec.pumpedHydroGw);
    setElectrolyzerGw(spec.electrolyzerGw);
    setTransmissionCapexKCr(spec.transmissionCapexKCr);
    setCarbonPriceUsdPerTonne(spec.carbonPriceUsdPerTonne);
  };

  const handleReset = () => {
    selectPreset('kakinada_vizag_green_h2');
    setRegionFilter('All');
    setSearchQuery('');
  };

  const result = useMemo(
    () =>
      simulateCleanEnergyGrid(analytics, {
        preset,
        solarWindTargetGw,
        pumpedHydroGw,
        electrolyzerGw,
        transmissionCapexKCr,
        carbonPriceUsdPerTonne,
        focusDistrictId: selectedDistrictId,
      }),
    [
      analytics,
      preset,
      solarWindTargetGw,
      pumpedHydroGw,
      electrolyzerGw,
      transmissionCapexKCr,
      carbonPriceUsdPerTonne,
      selectedDistrictId,
    ]
  );

  const top10DistrictsChart = useMemo(
    () =>
      result.districts.slice(0, 10).map((d) => ({
        name: d.districtName.length > 12 ? `${d.districtName.slice(0, 11)}…` : d.districtName,
        solarWindGw: d.solarWindGw,
        pumpedHydroGw: d.pumpedHydroGw,
        electrolyzerGw: Number((d.electrolyzerMw / 1000).toFixed(2)),
      })),
    [result.districts]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.districts.filter((d) => {
      if (regionFilter !== 'All' && d.region !== regionFilter) return false;
      if (!q) return true;
      return (
        d.districtName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.archetype.toLowerCase().includes(q)
      );
    });
  }, [result.districts, regionFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = cleanEnergyGridToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-clean-energy-grid-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone =
    result.gridReadinessStatus === 'Dispatchable Export Leader'
      ? 'text-emerald-700 dark:text-emerald-400'
      : result.gridReadinessStatus === 'Balanced Transition'
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-amber-700 dark:text-amber-400';

  return (
    <div className="space-y-6">
      {/* Control Panel & Closed-Loop Stress Lab Handoff */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Clean Energy Policy 4.0 (POL-CE-2024) &amp; Grid Transition Scenario
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {CLEAN_ENERGY_PRESETS[preset].description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Grid
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Energy CSV
            </button>
            <button
              type="button"
              onClick={() => onApplyEnergyShield(result.energyShockShieldPct, result.presetLabel)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Apply -{result.energyShockShieldPct.toFixed(0)}% Shield to Stress Lab
            </button>
          </div>
        </div>

        {/* Interactive Preset Switch */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          {PRESET_ORDER.map((id) => {
            const spec = CLEAN_ENERGY_PRESETS[id];
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectPreset(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  preset === id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {spec.shortLabel}
              </button>
            );
          })}
        </div>

        {/* 5 Policy & Infrastructure Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="sw-gw-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Solar &amp; Wind (2035)
              </label>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {solarWindTargetGw.toFixed(1)} GW
              </span>
            </div>
            <input
              id="sw-gw-slider"
              type="range"
              min={15}
              max={85}
              step={1}
              value={solarWindTargetGw}
              onChange={(e) => setSolarWindTargetGw(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="psp-gw-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Pumped-Hydro Storage
              </label>
              <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                {pumpedHydroGw.toFixed(1)} GW
              </span>
            </div>
            <input
              id="psp-gw-slider"
              type="range"
              min={2}
              max={22}
              step={0.5}
              value={pumpedHydroGw}
              onChange={(e) => setPumpedHydroGw(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="h2-gw-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Green H2 Electrolyzers
              </label>
              <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {electrolyzerGw.toFixed(1)} GW
              </span>
            </div>
            <input
              id="h2-gw-slider"
              type="range"
              min={0.5}
              max={12}
              step={0.5}
              value={electrolyzerGw}
              onChange={(e) => setElectrolyzerGw(Number(e.target.value))}
              className="w-full accent-teal-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="tx-capex-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Grid Evacuation Capex
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                ₹{transmissionCapexKCr.toFixed(0)}k Cr
              </span>
            </div>
            <input
              id="tx-capex-slider"
              type="range"
              min={5}
              max={45}
              step={1}
              value={transmissionCapexKCr}
              onChange={(e) => setTransmissionCapexKCr(Number(e.target.value))}
              className="w-full accent-slate-700 dark:accent-slate-300"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="cbam-price-slider" className="font-medium text-slate-700 dark:text-slate-300">
                CBAM / Carbon Price
              </label>
              <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                ${carbonPriceUsdPerTonne}/tCO2e
              </span>
            </div>
            <input
              id="cbam-price-slider"
              type="range"
              min={10}
              max={95}
              step={5}
              value={carbonPriceUsdPerTonne}
              onChange={(e) => setCarbonPriceUsdPerTonne(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2035 Renewable Grid Penetration
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {result.reShare2035Pct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            Curtailment {result.curtailment2035Pct.toFixed(1)}% · <span className={`font-sans font-medium ${statusTone}`}>{result.gridReadinessStatus}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Green Hydrogen LCOH &amp; Export
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            ${result.lcohUsdPerKg.toFixed(2)}/kg
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {result.greenAmmoniaMmtpa.toFixed(2)} MMTPA NH3 · {formatInrCrore(result.greenExportValueCrYr)}/yr
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Industrial HT Tariff &amp; Shock Shield
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            ₹{result.industrialTariff2035RsKwh.toFixed(2)}/kWh
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            -{result.tariffReductionPct.toFixed(1)}% vs 2025 · -{result.energyShockShieldPct.toFixed(1)}% shock shield
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Annual CO2e Abated &amp; POL-CE-2024
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.annualCo2eAbated2035Mt.toFixed(1)} MT/yr
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            CBAM {formatInrCrore(result.cbamTariffSavingsCrYr)}/yr · ₹{result.totalCleanCapexLakhCr.toFixed(2)} L Cr capex
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2025–2035 Statewide Power Dispatch Mix (TWh) &amp; Industrial Tariff Glidepath
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tracks usable renewable vs. residual thermal generation (left axis) against blended HT industrial tariff in ₹/kWh (right axis)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={result.yearlyTrajectory} margin={{ top: 8, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v} TWh`}
                  width={56}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[4.8, 8.0]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${Number(v).toFixed(1)}`}
                  width={48}
                />
                <Tooltip
                  formatter={(val, name) => {
                    const n = Number(val ?? 0);
                    const label = String(name ?? '');
                    if (label.includes('Tariff')) return [`₹${n.toFixed(2)}/kWh`, label];
                    return [`${n.toFixed(1)} TWh`, label];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="renewableGenTwh"
                  name="Usable Renewable Gen"
                  stackId="gen"
                  fill="#059669"
                  fillOpacity={0.32}
                  stroke="#059669"
                  strokeWidth={2}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="thermalGenTwh"
                  name="Residual Thermal Gen"
                  stackId="gen"
                  fill="#64748b"
                  fillOpacity={0.22}
                  stroke="#64748b"
                  strokeWidth={1.5}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="industrialTariffRsKwh"
                  name="Industrial Tariff (₹/kWh)"
                  stroke="#0284c7"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Top 10 Clean Energy &amp; Storage Anchor Districts (GW)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Rayalaseema Solar–Wind–PSP generation anchors paired with Kakinada–Vizag Green H2 port clusters
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top10DistrictsChart} margin={{ top: 6, right: 12, left: 0, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  height={46}
                />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v} GW`} width={48} />
                <Tooltip
                  formatter={(val, name) => [`${Number(val ?? 0).toFixed(2)} GW`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="solarWindGw" name="Solar & Wind" stackId="gw" fill="#10b981" />
                <Bar dataKey="pumpedHydroGw" name="Pumped-Hydro" stackId="gw" fill="#0284c7" />
                <Bar
                  dataKey="electrolyzerGw"
                  name="H2 Electrolyzer"
                  stackId="gw"
                  fill="#0d9488"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">POL-CE-2024 Waivers</span>
              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {formatInrCrore(result.totalPolCeWaiverCr)}
              </div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Direct Clean Energy Jobs</span>
              <div className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {result.estimatedCleanJobs.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 26-District Clean Energy Allocation Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Zap className="w-4 h-4 text-slate-500" />
              26-District Clean Energy, Pumped-Hydro &amp; Green H2 Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by 10-year clean energy investment; click any district to synchronize global spotlight context.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search district or hub..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              {(['All', 'Rayalaseema', 'Coastal Andhra', 'North Andhra'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    regionFilter === reg
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {reg === 'All' ? 'All (26)' : reg}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredDistricts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No districts match your current search or region filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setRegionFilter('All');
                setSearchQuery('');
              }}
              className="mt-3 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            >
              Clear Search &amp; Filters
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4 text-left font-medium">District</th>
                  <th className="py-2.5 px-3 text-left font-medium">Archetype</th>
                  <th className="py-2.5 px-3 text-right font-medium">Solar &amp; Wind</th>
                  <th className="py-2.5 px-3 text-right font-medium">Pumped-Hydro</th>
                  <th className="py-2.5 px-3 text-right font-medium">Electrolyzer</th>
                  <th className="py-2.5 px-3 text-right font-medium">Clean Capex</th>
                  <th className="py-2.5 px-3 text-right font-medium">CO2e Abated</th>
                  <th className="py-2.5 px-3 text-right font-medium">Tariff Savings</th>
                  <th className="py-2.5 px-4 text-right font-medium">Shock Shield</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredDistricts.map((row) => {
                  const isSelected = row.districtId === selectedDistrictId;
                  return (
                    <tr
                      key={row.districtId}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-emerald-50/50 dark:bg-emerald-950/20' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectDistrict(row.districtId)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-400">
                            {row.districtName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.region}
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                        {row.archetype}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
                        {row.solarWindGw.toFixed(2)} GW
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400">
                        {row.pumpedHydroGw.toFixed(2)} GW
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-teal-700 dark:text-teal-400">
                        {row.electrolyzerMw.toLocaleString('en-IN')} MW
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatInrCrore(row.cleanEnergyCapexCr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.annualCo2eAbatedKt.toLocaleString('en-IN')} kt
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatInrCrore(row.industrialTariffSavingsCr)}/yr
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        -{row.energyShockShieldPct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
