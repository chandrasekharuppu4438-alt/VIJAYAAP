import React, { useMemo, useState } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  Download,
  Droplets,
  RotateCcw,
  Search,
} from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { formatInrCrore } from '../utils/analytics';
import {
  simulateWaterIrrigationBasin,
  WATER_IRRIGATION_PRESETS,
  waterIrrigationToCsv,
  type RiverBasinName,
  type WaterIrrigationPresetId,
} from '../utils/waterIrrigationEngine';

interface WaterIrrigationPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onCompareTopBasinDistricts: (districtIds: string[], presetLabel: string) => void;
}

const PRESET_ORDER: WaterIrrigationPresetId[] = [
  'baseline_canal',
  'polavaram_interlinking',
  'rayalaseema_micro_horticulture',
  'climate_resilient_basin_2035',
];

const BASIN_FILTERS: Array<'All' | RiverBasinName> = [
  'All',
  'Godavari Delta & Polavaram',
  'Krishna–Guntur Basin',
  'Penna & Rayalaseema Lift',
  'North Coastal Vamsadhara–Nagavali',
];

const SHORT_BASIN_LABEL: Record<RiverBasinName, string> = {
  'Godavari Delta & Polavaram': 'Godavari',
  'Krishna–Guntur Basin': 'Krishna',
  'Penna & Rayalaseema Lift': 'Penna / Rayala',
  'North Coastal Vamsadhara–Nagavali': 'North Coastal',
};

export const WaterIrrigationPanel: React.FC<WaterIrrigationPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onCompareTopBasinDistricts,
}) => {
  const [preset, setPreset] = useState<WaterIrrigationPresetId>('polavaram_interlinking');
  const [polavaramCompletionPct, setPolavaramCompletionPct] = useState<number>(100);
  const [godavariPennaDiversionTmc, setGodavariPennaDiversionTmc] = useState<number>(165);
  const [microIrrigationCoveragePct, setMicroIrrigationCoveragePct] = useState<number>(52);
  const [horticultureShiftPct, setHorticultureShiftPct] = useState<number>(22);
  const [monsoonAnomalyPct, setMonsoonAnomalyPct] = useState<number>(0);
  const [basinFilter, setBasinFilter] = useState<'All' | RiverBasinName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const selectPreset = (next: WaterIrrigationPresetId) => {
    const spec = WATER_IRRIGATION_PRESETS[next];
    setPreset(next);
    setPolavaramCompletionPct(spec.polavaramCompletionPct);
    setGodavariPennaDiversionTmc(spec.godavariPennaDiversionTmc);
    setMicroIrrigationCoveragePct(spec.microIrrigationCoveragePct);
    setHorticultureShiftPct(spec.horticultureShiftPct);
    setMonsoonAnomalyPct(spec.monsoonAnomalyPct);
  };

  const handleReset = () => {
    selectPreset('polavaram_interlinking');
    setBasinFilter('All');
    setSearchQuery('');
  };

  const result = useMemo(
    () =>
      simulateWaterIrrigationBasin(analytics, {
        preset,
        polavaramCompletionPct,
        godavariPennaDiversionTmc,
        microIrrigationCoveragePct,
        horticultureShiftPct,
        monsoonAnomalyPct,
        focusDistrictId: selectedDistrictId,
      }),
    [
      analytics,
      preset,
      polavaramCompletionPct,
      godavariPennaDiversionTmc,
      microIrrigationCoveragePct,
      horticultureShiftPct,
      monsoonAnomalyPct,
      selectedDistrictId,
    ]
  );

  const basinChartData = useMemo(
    () =>
      result.basinSummary.map((b) => ({
        name: SHORT_BASIN_LABEL[b.basin],
        fullBasin: b.basin,
        securedWaterTmc: b.securedWaterTmc,
        avgDroughtResilience: b.avgDroughtResilience,
        agriGvaUpliftCr: b.agriGvaUpliftCr,
      })),
    [result.basinSummary]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.districts.filter((d) => {
      if (basinFilter !== 'All' && d.basin !== basinFilter) return false;
      if (!q) return true;
      return (
        d.districtName.toLowerCase().includes(q) ||
        d.basin.toLowerCase().includes(q) ||
        d.flagshipCropCluster.toLowerCase().includes(q)
      );
    });
  }, [result.districts, basinFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = waterIrrigationToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-water-irrigation-basin-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone =
    result.basinSecurityStatus === 'Water-Secure & Drought-Proof'
      ? 'text-emerald-700 dark:text-emerald-400'
      : result.basinSecurityStatus === 'Transitional — Canal Dependent'
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-red-700 dark:text-red-400';

  const top4Ids = result.districts.slice(0, 4).map((d) => d.districtId);

  return (
    <div className="space-y-6">
      {/* Control Panel & Closed-Loop Comparator Handoff */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Polavaram–Godavari–Krishna–Penna Basin &amp; Crop Diversification Scenario
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {WATER_IRRIGATION_PRESETS[preset].description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Basin
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Basin CSV
            </button>
            <button
              type="button"
              onClick={() => onCompareTopBasinDistricts(top4Ids, result.presetLabel)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-sky-600 dark:hover:bg-sky-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Compare Top 4 Basin Gainers
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Preset Switch */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          {PRESET_ORDER.map((id) => {
            const spec = WATER_IRRIGATION_PRESETS[id];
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

        {/* 5 Basin & Monsoon Levers */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="polavaram-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Polavaram Completion
              </label>
              <span className="font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                {polavaramCompletionPct}%
              </span>
            </div>
            <input
              id="polavaram-slider"
              type="range"
              min={40}
              max={100}
              step={2}
              value={polavaramCompletionPct}
              onChange={(e) => setPolavaramCompletionPct(Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="diversion-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Godavari–Penna Link
              </label>
              <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                {godavariPennaDiversionTmc} TMC
              </span>
            </div>
            <input
              id="diversion-slider"
              type="range"
              min={20}
              max={220}
              step={5}
              value={godavariPennaDiversionTmc}
              onChange={(e) => setGodavariPennaDiversionTmc(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="micro-irr-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Micro-Irrigation (Drip)
              </label>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {microIrrigationCoveragePct}%
              </span>
            </div>
            <input
              id="micro-irr-slider"
              type="range"
              min={25}
              max={82}
              step={1}
              value={microIrrigationCoveragePct}
              onChange={(e) => setMicroIrrigationCoveragePct(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="horti-shift-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Horticulture Crop Shift
              </label>
              <span className="font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                {horticultureShiftPct}%
              </span>
            </div>
            <input
              id="horti-shift-slider"
              type="range"
              min={8}
              max={45}
              step={1}
              value={horticultureShiftPct}
              onChange={(e) => setHorticultureShiftPct(Number(e.target.value))}
              className="w-full accent-teal-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="monsoon-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Monsoon Stress Anomaly
              </label>
              <span
                className={`font-mono tabular-nums font-semibold ${
                  monsoonAnomalyPct < 0
                    ? 'text-red-700 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {monsoonAnomalyPct > 0 ? '+' : ''}
                {monsoonAnomalyPct}%
              </span>
            </div>
            <input
              id="monsoon-slider"
              type="range"
              min={-30}
              max={15}
              step={5}
              value={monsoonAnomalyPct}
              onChange={(e) => setMonsoonAnomalyPct(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Basin Water Secured (2035)
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-sky-700 dark:text-sky-400">
            {result.totalWaterSecuredTmc.toFixed(1)} TMCft
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {result.microWaterSavedTmc.toFixed(1)} TMC drip-saved · <span className={`font-sans font-medium ${statusTone}`}>{result.basinSecurityStatus}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Groundwater Extraction &amp; Drought Safety
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.groundwaterStage2035Pct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            vs {result.groundwaterStage2025Pct.toFixed(1)}% base · {result.droughtSafeCroppedAreaPct.toFixed(1)}% drought-safe area
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2035 Incremental Agri-Horti GVA
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{formatInrCrore(result.agriGvaUplift2035Cr)}/yr
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            Above business-as-usual baseline across 4 river basins
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2035 Net Farm Income per Hectare
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            ₹{result.avgFarmIncome2035LakhHa.toFixed(2)} L/ha
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium">
            +{result.farmIncomeGainPct.toFixed(1)}% real income gain vs 2025
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2025–2035 Agri-Horti GVA Trajectory (₹ Thousand Cr) &amp; Groundwater Stage (%)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compares statewide agricultural GVA expansion (left axis) against groundwater extraction stage relative to the 70% semi-critical ceiling (right axis)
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
                  tickFormatter={(v) => `₹${v}k`}
                  width={54}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[30, 85]}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `${v}%`}
                  width={44}
                />
                <Tooltip
                  formatter={(val, name) => {
                    const n = Number(val ?? 0);
                    const label = String(name ?? '');
                    if (label.includes('Groundwater')) return [`${n.toFixed(1)}% extraction`, label];
                    return [`₹${n.toFixed(1)} Thousand Cr`, label];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <ReferenceLine
                  yAxisId="right"
                  y={70}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{ value: '70% Semi-Critical', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="agriHortiGvaKCr"
                  name="Agri-Horti GVA (₹k Cr)"
                  fill="#059669"
                  fillOpacity={0.24}
                  stroke="#059669"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="groundwaterExtractionPct"
                  name="Groundwater Stage (%)"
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
              4 River-Basin Water Allocation (TMCft) &amp; Resilience
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Surface &amp; micro-saved water distribution across AP&apos;s four hydrological command basins
            </p>
          </div>

          <div className="h-48 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={basinChartData} margin={{ top: 6, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}T`} width={44} />
                <Tooltip
                  formatter={(val) => [`${Number(val ?? 0).toFixed(1)} TMCft`, 'Water Secured']}
                />
                <Bar dataKey="securedWaterTmc" name="Water Secured (TMCft)" fill="#0284c7" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
            {result.basinSummary.map((b) => (
              <div key={b.basin} className="py-1.5 flex items-center justify-between text-xs gap-2">
                <div className="truncate">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {SHORT_BASIN_LABEL[b.basin]}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 ml-1.5">
                    · {b.districtCount} dist · GW {b.avgGroundwaterStagePct}%
                  </span>
                </div>
                <div className="font-mono tabular-nums shrink-0 text-right">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    +{formatInrCrore(b.agriGvaUpliftCr)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 26-District Water, Irrigation & Crop Ledger */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Droplets className="w-4 h-4 text-slate-500" />
              26-District River-Basin Irrigation, Groundwater &amp; Crop Diversification Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by projected 2035 Agri-Horti GVA uplift; click any district to synchronize global spotlight context.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search district or crop..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 w-52 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              {BASIN_FILTERS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBasinFilter(b)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    basinFilter === b
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {b === 'All' ? 'All (26)' : SHORT_BASIN_LABEL[b]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredDistricts.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              No districts match your current search or river-basin filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setBasinFilter('All');
                setSearchQuery('');
              }}
              className="mt-3 px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-400 border border-sky-200 dark:border-sky-800 rounded-lg hover:bg-sky-50 dark:hover:bg-sky-950/40"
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
                  <th className="py-2.5 px-3 text-left font-medium">Flagship Crop Cluster</th>
                  <th className="py-2.5 px-3 text-right font-medium">Water Secured</th>
                  <th className="py-2.5 px-3 text-right font-medium">Irrigated (25→35)</th>
                  <th className="py-2.5 px-3 text-right font-medium">Micro-Irr</th>
                  <th className="py-2.5 px-3 text-right font-medium">GW Stage</th>
                  <th className="py-2.5 px-3 text-right font-medium">Farm Income</th>
                  <th className="py-2.5 px-3 text-right font-medium">Resilience</th>
                  <th className="py-2.5 px-4 text-right font-medium">2035 GVA Uplift</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredDistricts.map((row) => {
                  const isSelected = row.districtId === selectedDistrictId;
                  const gwTone =
                    row.groundwaterStagePct >= 70
                      ? 'text-red-700 dark:text-red-400 font-semibold'
                      : row.groundwaterStagePct >= 58
                      ? 'text-amber-700 dark:text-amber-400 font-medium'
                      : 'text-emerald-700 dark:text-emerald-400 font-medium';
                  return (
                    <tr
                      key={row.districtId}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-sky-50/50 dark:bg-sky-950/20' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectDistrict(row.districtId)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-400">
                            {row.districtName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {SHORT_BASIN_LABEL[row.basin]} · {row.region}
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                        {row.flagshipCropCluster}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-sky-700 dark:text-sky-400 font-medium">
                        {row.waterSecuredTmc.toFixed(1)} TMC
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.baselineIrrigatedPct.toFixed(0)}% → {row.projected2035IrrigatedPct.toFixed(0)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.microIrrigationPct.toFixed(0)}%
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${gwTone}`}>
                        {row.groundwaterStagePct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        ₹{row.farmIncomeLakhPerHa.toFixed(2)}L/ha
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.droughtResilienceScore.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                        +{formatInrCrore(row.agriGvaUpliftCr)}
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
