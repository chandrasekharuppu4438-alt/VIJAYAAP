import React, { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Download,
  Landmark,
  Percent,
  Search,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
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
import type { ComputedDistrictAnalytics } from '../types/economic';
import {
  FISCAL_PRESETS,
  fiscalSustainabilityToCsv,
  simulateFiscalSustainability,
  type FiscalPresetId,
} from '../utils/fiscalSustainabilityEngine';
import { formatInr, formatInrCrore } from '../utils/analytics';

interface FiscalSustainabilityPanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onApplyCapexHeadroom: (budgetCr: number) => void;
}

const PRESET_ORDER: FiscalPresetId[] = [
  'current_baseline',
  'frbm_consolidation',
  'capex_led_growth',
  'revenue_shock_stress',
];

export const FiscalSustainabilityPanel: React.FC<FiscalSustainabilityPanelProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onApplyCapexHeadroom,
}) => {
  const [preset, setPreset] = useState<FiscalPresetId>('frbm_consolidation');
  const [nominalGsdpGrowthPct, setNominalGsdpGrowthPct] = useState<number>(
    FISCAL_PRESETS.frbm_consolidation.nominalGsdpGrowthPct
  );
  const [sgstBuoyancy, setSgstBuoyancy] = useState<number>(
    FISCAL_PRESETS.frbm_consolidation.sgstBuoyancy
  );
  const [capexTargetGsdpPct, setCapexTargetGsdpPct] = useState<number>(
    FISCAL_PRESETS.frbm_consolidation.capexTargetGsdpPct
  );
  const [revExpRationalizationGsdpPct, setRevExpRationalizationGsdpPct] = useState<number>(
    FISCAL_PRESETS.frbm_consolidation.revExpRationalizationGsdpPct
  );
  const [sdlBorrowingRatePct, setSdlBorrowingRatePct] = useState<number>(
    FISCAL_PRESETS.frbm_consolidation.sdlBorrowingRatePct
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [regionFilter, setRegionFilter] = useState<string>('All');

  const applyPreset = (pid: FiscalPresetId) => {
    const spec = FISCAL_PRESETS[pid];
    setPreset(pid);
    setNominalGsdpGrowthPct(spec.nominalGsdpGrowthPct);
    setSgstBuoyancy(spec.sgstBuoyancy);
    setCapexTargetGsdpPct(spec.capexTargetGsdpPct);
    setRevExpRationalizationGsdpPct(spec.revExpRationalizationGsdpPct);
    setSdlBorrowingRatePct(spec.sdlBorrowingRatePct);
  };

  const result = useMemo(
    () =>
      simulateFiscalSustainability(analytics, {
        preset,
        nominalGsdpGrowthPct,
        sgstBuoyancy,
        capexTargetGsdpPct,
        revExpRationalizationGsdpPct,
        sdlBorrowingRatePct,
        focusDistrictId: selectedDistrictId,
      }),
    [
      analytics,
      preset,
      nominalGsdpGrowthPct,
      sgstBuoyancy,
      capexTargetGsdpPct,
      revExpRationalizationGsdpPct,
      sdlBorrowingRatePct,
      selectedDistrictId,
    ]
  );

  const filteredDistricts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return result.districts.filter((d) => {
      const regionOk = regionFilter === 'All' || d.region === regionFilter;
      const queryOk =
        !q ||
        d.districtName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.buoyancyTier.toLowerCase().includes(q);
      return regionOk && queryOk;
    });
  }, [result.districts, searchQuery, regionFilter]);

  const handleDownloadCsv = () => {
    const csv = fiscalSustainabilityToCsv(result);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-fiscal-frbm-own-tax-${preset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const statusTone =
    result.frbmStatusLabel === 'FRBM Compliant & Sustainable'
      ? 'text-emerald-700 dark:text-emerald-400'
      : result.frbmStatusLabel === 'Watchlist — Borderline FRBM'
      ? 'text-amber-700 dark:text-amber-400'
      : 'text-red-700 dark:text-red-400';

  return (
    <div className="space-y-6">
      {/* Control Studio Card */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              State Fiscal Buoyancy, Own-Tax Mobilization &amp; FRBM Debt-Sustainability Lab (2025–2035)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Models 26-district SGST, Stamp Duty, Excise &amp; Royalty revenues alongside exact FRBM debt-to-GSDP dynamics and safe annual Capital Outlay headroom.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onApplyCapexHeadroom(result.safeAnnualCapexHeadroomCr)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              Apply Safe ₹{result.safeAnnualCapexHeadroomCr.toLocaleString('en-IN')} Cr to KKT
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Tax Matrix (.csv)
            </button>
          </div>
        </div>

        {/* 4 Fiscal Presets */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {PRESET_ORDER.map((pid) => {
            const spec = FISCAL_PRESETS[pid];
            const active = preset === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => applyPreset(pid)}
                className={`text-left px-3 py-2.5 rounded-lg border text-xs transition-colors ${
                  active
                    ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-100'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <p className="font-semibold">{spec.shortLabel}</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                  {spec.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* 5 Interactive Fiscal Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-1">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Nominal GSDP Growth</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {nominalGsdpGrowthPct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={7.5}
              max={16}
              step={0.1}
              value={nominalGsdpGrowthPct}
              onChange={(e) => setNominalGsdpGrowthPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">SGST Tax Buoyancy</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {sgstBuoyancy.toFixed(2)}×
              </span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.5}
              step={0.02}
              value={sgstBuoyancy}
              onChange={(e) => setSgstBuoyancy(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Capex Target / GSDP</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {capexTargetGsdpPct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={1.5}
              max={6.0}
              step={0.1}
              value={capexTargetGsdpPct}
              onChange={(e) => setCapexTargetGsdpPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">Rev. Exp. Rationalization</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {revExpRationalizationGsdpPct >= 0 ? '+' : ''}
                {revExpRationalizationGsdpPct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={-2.0}
              max={2.5}
              step={0.1}
              value={revExpRationalizationGsdpPct}
              onChange={(e) => setRevExpRationalizationGsdpPct(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-600 dark:text-slate-400">SDL Borrowing Rate</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {sdlBorrowingRatePct.toFixed(1)}%
              </span>
            </div>
            <input
              type="range"
              min={6.0}
              max={10.0}
              step={0.1}
              value={sdlBorrowingRatePct}
              onChange={(e) => setSdlBorrowingRatePct(Number(e.target.value))}
              className="w-full accent-amber-600 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>2035 Debt-to-GSDP Ratio</span>
            <Landmark className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.debtToGsdp2035Pct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            2025: {result.debtToGsdp2025Pct.toFixed(1)}% ({result.debtRatioChangeBps > 0 ? `+${result.debtRatioChangeBps}` : result.debtRatioChangeBps} bps)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>2035 Fiscal Deficit / GSDP</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {result.fiscalDeficit2035PctGsdp.toFixed(2)}%
          </p>
          <p className={`mt-1 text-xs font-medium ${statusTone}`}>
            {result.frbmStatusLabel} ({result.frbmCompliantYearsCount}/11 yrs ≤3.5%)
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>2035 Own-Tax Revenue (OTR)</span>
            <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(result.projectedOwnTax2035Cr)}
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            10-Yr CAGR: +{result.ownTaxCagrPct.toFixed(2)}% · 2025: {formatInrCrore(result.baselineOwnTax2025Cr)}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Interest / Revenue (IP/RR)</span>
            <Percent className="w-4 h-4 text-slate-400" />
          </div>
          <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {result.interestToRevenue2035Pct.toFixed(1)}%
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            r − g spread: {result.rMinusGSpreadBps > 0 ? `+${result.rMinusGSpreadBps}` : result.rMinusGSpreadBps} bps · Rev Def: {result.revenueDeficit2035PctGsdp.toFixed(2)}%
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left: FRBM Debt-to-GSDP & Deficit Glidepath */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              FRBM Debt-to-GSDP &amp; Fiscal Deficit Glidepath (2025–2035)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Fiscal Deficit &amp; Revenue Deficit (% GSDP, left axis) against Debt-to-GSDP trajectory (right axis) and 3.5% FRBM ceiling.
            </p>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={result.yearlyTrajectory}
                margin={{ top: 8, right: 16, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="%"
                  domain={[-2, 7]}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#1d4ed8' }}
                  unit="%"
                  domain={[20, 48]}
                />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => [
                    `${Number(val ?? 0).toFixed(2)}%`,
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <ReferenceLine
                  yAxisId="left"
                  y={3.5}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{ value: 'FRBM 3.5%', position: 'insideTopRight', fontSize: 10, fill: '#dc2626' }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="fiscalDeficitPctGsdp"
                  name="Fiscal Deficit (% GSDP)"
                  fill="#0f172a"
                  radius={[3, 3, 0, 0]}
                />
                <Bar
                  yAxisId="left"
                  dataKey="revenueDeficitPctGsdp"
                  name="Revenue Deficit (% GSDP)"
                  fill="#d97706"
                  radius={[3, 3, 0, 0]}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="debtToGsdpPct"
                  name="Debt / GSDP (%)"
                  stroke="#1d4ed8"
                  strokeWidth={2.4}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Revenue Mobilization vs Capital Outlay */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Revenue Receipts Composition vs. Capital Outlay (₹ Cr)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Stacked Own-Tax, Central Devolution &amp; Non-Tax receipts alongside annual public Capital Outlay expansion.
            </p>
          </div>
          <div className="h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={result.yearlyTrajectory}
                margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="year" tick={{ fontSize: 11, fill: '#64748b' }} />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v) => `₹${(Number(v) / 100000).toFixed(1)}L`}
                />
                <Tooltip
                  formatter={(val: unknown, name: unknown) => [
                    `₹${Number(val ?? 0).toLocaleString('en-IN')} Cr`,
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '8px',
                    borderColor: '#cbd5e1',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey="ownTaxRevenueCr"
                  stackId="rev"
                  name="Own-Tax Revenue"
                  fill="#1d4ed8"
                />
                <Bar
                  dataKey="centralTransfersCr"
                  stackId="rev"
                  name="Central Devolution & Grants"
                  fill="#94a3b8"
                />
                <Bar
                  dataKey="nonTaxRevenueCr"
                  stackId="rev"
                  name="Non-Tax & Royalties"
                  fill="#059669"
                  radius={[4, 4, 0, 0]}
                />
                <Line
                  type="monotone"
                  dataKey="capitalOutlayCr"
                  name="Capital Outlay (₹ Cr)"
                  stroke="#d97706"
                  strokeWidth={2.4}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 26-District Own-Tax Revenue Contribution Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              26-District Own-Tax &amp; Non-Tax Fiscal Contribution Matrix (2025 → 2035)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Estimated district-level SGST, Stamp Duty, Excise/MV, and Mineral/Port Non-Tax shares calibrated to AP&apos;s fiscal structure.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter district or tier..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-44"
              />
            </div>
            <select
              aria-label="Filter fiscal region"
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              <option value="All">All Regions</option>
              <option value="North Andhra">North Andhra</option>
              <option value="Coastal Andhra">Coastal Andhra</option>
              <option value="Rayalaseema">Rayalaseema</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-2.5 px-4">District</th>
                <th className="py-2.5 px-3 text-right">SGST (Cr)</th>
                <th className="py-2.5 px-3 text-right">Stamp (Cr)</th>
                <th className="py-2.5 px-3 text-right">Excise/MV</th>
                <th className="py-2.5 px-3 text-right">Royalties</th>
                <th className="py-2.5 px-3 text-right">2025 Total</th>
                <th className="py-2.5 px-3 text-right">2035 Proj.</th>
                <th className="py-2.5 px-3 text-right">Tax / GDDP</th>
                <th className="py-2.5 px-4 text-right">Tax / Capita</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredDistricts.map((row) => {
                const isSel = row.districtId === selectedDistrictId;
                return (
                  <tr
                    key={row.districtId}
                    onClick={() => onSelectDistrict(row.districtId)}
                    className={`cursor-pointer transition-colors ${
                      isSel
                        ? 'bg-blue-50/70 dark:bg-blue-950/30'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="py-2.5 px-4">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {row.districtName}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {row.region} · {row.ownRevenueShareOfStatePct}% of AP
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      ₹{row.sgstRevenueCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      ₹{row.stampDutyCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      ₹{row.exciseAndMvCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      ₹{row.nonTaxRoyaltyCr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      ₹{row.totalOwnRevenue2025Cr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                      ₹{row.projectedOwnRevenue2035Cr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {row.taxToGddpPct.toFixed(2)}%
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      {formatInr(row.ownTaxPerCapitaRs)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
