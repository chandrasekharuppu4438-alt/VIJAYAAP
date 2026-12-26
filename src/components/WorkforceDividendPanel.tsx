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
  ArrowUpRight,
  Download,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { formatInr, formatInrCrore } from '../utils/analytics';
import {
  simulateWorkforceDividend,
  WORKFORCE_PRESETS,
  workforceDividendToCsv,
  type WorkforcePresetId,
} from '../utils/workforceDividendEngine';

interface WorkforceDividendPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onApplyTalentSiteToPolicyRoi: (
    districtId: string,
    sectorId: string,
    districtName: string,
    readinessScore: number
  ) => void;
}

const PRESET_ORDER: WorkforcePresetId[] = [
  'status_quo_migration',
  'vizag_amaravati_gcc',
  'corridor_iti_apprenticeship',
  'women_lfpr_demographic_dividend',
];

const SECTOR_LABELS: Record<string, string> = {
  'it-services': 'IT & GCC Services',
  manufacturing: 'Advanced Manufacturing',
  'food-processing': 'Food Processing',
  'renewable-energy': 'Clean Energy & PSP',
};

export const WorkforceDividendPanel: React.FC<WorkforceDividendPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onApplyTalentSiteToPolicyRoi,
}) => {
  const [preset, setPreset] = useState<WorkforcePresetId>('vizag_amaravati_gcc');
  const [targetFemaleLfprPct, setTargetFemaleLfprPct] = useState<number>(44.5);
  const [annualUpskillingLakh, setAnnualUpskillingLakh] = useState<number>(7.5);
  const [stemRetentionBoostPct, setStemRetentionBoostPct] = useState<number>(45);
  const [itGccWageArbitragePct, setItGccWageArbitragePct] = useState<number>(34);
  const [skillingBudgetCrYr, setSkillingBudgetCrYr] = useState<number>(2400);
  const [regionFilter, setRegionFilter] = useState<'All' | RegionName>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const selectPreset = (next: WorkforcePresetId) => {
    const spec = WORKFORCE_PRESETS[next];
    setPreset(next);
    setTargetFemaleLfprPct(spec.targetFemaleLfprPct);
    setAnnualUpskillingLakh(spec.annualUpskillingLakh);
    setStemRetentionBoostPct(spec.stemRetentionBoostPct);
    setItGccWageArbitragePct(spec.itGccWageArbitragePct);
    setSkillingBudgetCrYr(spec.skillingBudgetCrYr);
  };

  const handleReset = () => {
    selectPreset('vizag_amaravati_gcc');
    setRegionFilter('All');
    setSearchQuery('');
  };

  const result = useMemo(
    () =>
      simulateWorkforceDividend(analytics, {
        preset,
        targetFemaleLfprPct,
        annualUpskillingLakh,
        stemRetentionBoostPct,
        itGccWageArbitragePct,
        skillingBudgetCrYr,
        focusDistrictId: selectedDistrictId,
      }),
    [
      analytics,
      preset,
      targetFemaleLfprPct,
      annualUpskillingLakh,
      stemRetentionBoostPct,
      itGccWageArbitragePct,
      skillingBudgetCrYr,
      selectedDistrictId,
    ]
  );

  const top10TalentChart = useMemo(
    () =>
      result.districts.slice(0, 10).map((d) => ({
        name: d.districtName.length > 12 ? `${d.districtName.slice(0, 11)}…` : d.districtName,
        stemGradsK: d.annualStemGradsK,
        itiTechsK: d.annualItiTechsK,
        readiness: d.talentReadinessScore,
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
        d.talentArchetype.toLowerCase().includes(q)
      );
    });
  }, [result.districts, regionFilter, searchQuery]);

  const handleExportCsv = () => {
    const csv = workforceDividendToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-workforce-skill-dividend-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone =
    result.dividendStatus === 'High Demographic Dividend'
      ? 'text-emerald-700 dark:text-emerald-400'
      : result.dividendStatus === 'Moderate Skill Catch-Up'
      ? 'text-sky-700 dark:text-sky-400'
      : 'text-amber-700 dark:text-amber-400';

  return (
    <div className="space-y-6">
      {/* Control Panel & Closed-Loop Policy ROI Handoff */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Human Capital, Skill-Demand &amp; Demographic Dividend Scenario
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {WORKFORCE_PRESETS[preset].description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start xl:self-auto">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Levers
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Talent CSV
            </button>
            <button
              type="button"
              onClick={() =>
                onApplyTalentSiteToPolicyRoi(
                  result.focusDistrict.districtId,
                  result.focusDistrict.bestMatchedSectorId,
                  result.focusDistrict.districtName,
                  result.focusDistrict.talentReadinessScore
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Run Policy ROI in {result.focusDistrict.districtName}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Interactive Preset Switch */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg w-fit">
          {PRESET_ORDER.map((id) => {
            const spec = WORKFORCE_PRESETS[id];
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

        {/* 5 Human Capital Policy Sliders */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-5 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="flfpr-slider" className="font-medium text-slate-700 dark:text-slate-300">
                2035 Female LFPR
              </label>
              <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                {targetFemaleLfprPct.toFixed(1)}%
              </span>
            </div>
            <input
              id="flfpr-slider"
              type="range"
              min={32}
              max={56}
              step={0.5}
              value={targetFemaleLfprPct}
              onChange={(e) => setTargetFemaleLfprPct(Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="upskill-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Annual Upskilling
              </label>
              <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {annualUpskillingLakh.toFixed(1)} L/yr
              </span>
            </div>
            <input
              id="upskill-slider"
              type="range"
              min={2}
              max={14}
              step={0.5}
              value={annualUpskillingLakh}
              onChange={(e) => setAnnualUpskillingLakh(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="stem-ret-slider" className="font-medium text-slate-700 dark:text-slate-300">
                STEM Retention Boost
              </label>
              <span className="font-mono tabular-nums font-semibold text-indigo-700 dark:text-indigo-400">
                +{stemRetentionBoostPct}%
              </span>
            </div>
            <input
              id="stem-ret-slider"
              type="range"
              min={0}
              max={65}
              step={1}
              value={stemRetentionBoostPct}
              onChange={(e) => setStemRetentionBoostPct(Number(e.target.value))}
              className="w-full accent-indigo-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="wage-arb-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Metro Cost Arbitrage
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {itGccWageArbitragePct}%
              </span>
            </div>
            <input
              id="wage-arb-slider"
              type="range"
              min={18}
              max={42}
              step={1}
              value={itGccWageArbitragePct}
              onChange={(e) => setItGccWageArbitragePct(Number(e.target.value))}
              className="w-full accent-slate-700 dark:accent-slate-300"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="skill-budget-slider" className="font-medium text-slate-700 dark:text-slate-300">
                Skilling Budget
              </label>
              <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                ₹{skillingBudgetCrYr.toLocaleString('en-IN')} Cr/yr
              </span>
            </div>
            <input
              id="skill-budget-slider"
              type="range"
              min={500}
              max={5500}
              step={100}
              value={skillingBudgetCrYr}
              onChange={(e) => setSkillingBudgetCrYr(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            10-Year Formal Industrial &amp; GCC Jobs
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {result.totalFormalJobs10YrLakh.toFixed(1)} Lakh
          </div>
          <div className={`mt-1 text-xs font-medium ${statusTone}`}>
            {result.dividendStatus}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2035 Female LFPR &amp; STEM Retention
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.femaleLfpr2035Pct.toFixed(1)}%
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            +{Number(result.femaleLfpr2035Pct - result.femaleLfpr2025Pct).toFixed(1)} pp vs 2025 · {result.stemRetention2035Pct.toFixed(1)}% STEM retained
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            2035 Demographic GSDP Dividend
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {formatInrCrore(result.annualGsdpDividend2035Cr)}/yr
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            ₹{result.cumulativeGsdpDividendLakhCr.toFixed(2)} Lakh Cr cumulative (10 yr)
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Skilling Treasury ROI &amp; Wage Edge
          </div>
          <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.skillingFiscalRoiMultiple.toFixed(2)}x
          </div>
          <div className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {result.avgMetroWageArbitragePct.toFixed(1)}% avg wage edge vs Tier-1 metros
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <section className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              2025–2035 Formal Job Creation (Lakh) &amp; Labor Productivity Trajectory
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Cumulative formal sector job absorption (left axis) paired with output per worker in ₹ Lakh/yr (right axis)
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
                  tickFormatter={(v) => `${v}L`}
                  width={48}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${Number(v).toFixed(1)}L`}
                  width={54}
                />
                <Tooltip
                  formatter={(val, name) => {
                    const n = Number(val ?? 0);
                    const label = String(name ?? '');
                    if (label.includes('Productivity')) return [`₹${n.toFixed(2)} Lakh/worker`, label];
                    return [`${n.toFixed(2)} Lakh jobs`, label];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Area
                  yAxisId="left"
                  type="monotone"
                  dataKey="cumulativeFormalJobsLakh"
                  name="Cumulative Formal Jobs"
                  fill="#2563eb"
                  fillOpacity={0.22}
                  stroke="#2563eb"
                  strokeWidth={2}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="laborProductivityLakhRs"
                  name="Labor Productivity (₹L)"
                  stroke="#059669"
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
              Top 10 AP Talent Hubs — Annual STEM &amp; ITI Pipeline (k/yr)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compares engineering/STEM graduates vs. ITI &amp; polytechnic technicians across leading AP talent corridors
            </p>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top10TalentChart} margin={{ top: 6, right: 12, left: 0, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.22} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  height={46}
                />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${v}k`} width={44} />
                <Tooltip
                  formatter={(val, name) => [`${Number(val ?? 0).toFixed(1)}k / yr`, String(name ?? '')]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="stemGradsK" name="STEM & Engg Grads" stackId="pipe" fill="#4f46e5" />
                <Bar
                  dataKey="itiTechsK"
                  name="ITI & Poly Technicians"
                  stackId="pipe"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Working-Age Base (15–59)</span>
              <div className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                {result.baselineWorkingAgeLakh.toFixed(1)} Lakh
              </div>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">State Avg Talent Readiness</span>
              <div className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 mt-0.5">
                {result.avgTalentReadinessScore.toFixed(1)} / 100
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* 26-District Talent Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Users className="w-4 h-4 text-slate-500" />
              26-District Talent Readiness, Wage Arbitrage &amp; Sector Matching Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Ranked by composite Talent Readiness Score; click any district to synchronize context or launch its matched Policy ROI model.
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
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 w-52 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              {(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'] as const).map((reg) => (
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
              className="mt-3 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/40"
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
                  <th className="py-2.5 px-3 text-left font-medium">Talent Archetype</th>
                  <th className="py-2.5 px-3 text-right font-medium">STEM / ITI (k/yr)</th>
                  <th className="py-2.5 px-3 text-right font-medium">Female LFPR</th>
                  <th className="py-2.5 px-3 text-right font-medium">STEM Ret.</th>
                  <th className="py-2.5 px-3 text-right font-medium">Wage (Arbitrage)</th>
                  <th className="py-2.5 px-3 text-right font-medium">Readiness</th>
                  <th className="py-2.5 px-3 text-left font-medium">Matched Sector</th>
                  <th className="py-2.5 px-4 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {filteredDistricts.map((row) => {
                  const isSelected = row.districtId === selectedDistrictId;
                  return (
                    <tr
                      key={row.districtId}
                      className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                        isSelected ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectDistrict(row.districtId)}
                          className="text-left group"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                            {row.districtName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {row.region} · {row.workingAgePopLakh.toFixed(1)}L working-age
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-medium">
                        {row.talentArchetype}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.annualStemGradsK.toFixed(1)}k / {row.annualItiTechsK.toFixed(1)}k
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.femaleLfpr2035Pct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-indigo-700 dark:text-indigo-400 font-medium">
                        {row.stemRetentionPct.toFixed(1)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatInr(row.skilledWageRsMonth)}{' '}
                        <span className="text-emerald-700 dark:text-emerald-400">(-{row.metroCostArbitragePct.toFixed(0)}%)</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                        {row.talentReadinessScore.toFixed(1)}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        {SECTOR_LABELS[row.bestMatchedSectorId] ?? row.bestMatchedSectorId}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            onApplyTalentSiteToPolicyRoi(
                              row.districtId,
                              row.bestMatchedSectorId,
                              row.districtName,
                              row.talentReadinessScore
                            )
                          }
                          className="text-blue-700 dark:text-blue-400 hover:underline font-medium whitespace-nowrap"
                        >
                          Test ROI
                        </button>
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
