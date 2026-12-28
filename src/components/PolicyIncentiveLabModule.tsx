import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Download, Search } from 'lucide-react';
import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import type { ActiveModule, ComputedDistrictAnalytics } from '../types/economic';
import { formatInrCrore } from '../utils/analytics';
import {
  CORRIDOR_LABELS,
  ENTERPRISE_TIER_META,
  evaluatePolicyIncentiveRoi,
  policySiteSelectionToCsv,
  type EnterpriseTier,
  type SocialPriority,
  type StrategicCorridorId,
} from '../utils/policyIncentiveEngine';
import { WorkforceDividendPanel } from './WorkforceDividendPanel';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';

interface PolicyIncentiveLabModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onNavigate?: (mod: ActiveModule) => void;
}

export const PolicyIncentiveLabModule: React.FC<PolicyIncentiveLabModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onNavigate,
}) => {
  const [viewMode, setViewMode] = useState<'policy' | 'workforce'>('policy');
  const [sectorId, setSectorId] = useState<string>('manufacturing');
  const [capexCr, setCapexCr] = useState<number>(280);
  const [enterpriseTier, setEnterpriseTier] = useState<EnterpriseTier>('large');
  const [socialPriority, setSocialPriority] = useState<SocialPriority>('general');
  const [corridorFilter, setCorridorFilter] = useState<'all' | StrategicCorridorId>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [talentHandoffBanner, setTalentHandoffBanner] = useState<{
    districtName: string;
    sectorName: string;
    readinessScore: number;
  } | null>(null);

  const selectedSector = useMemo(
    () => INVESTMENT_SECTORS.find((s) => s.id === sectorId) ?? INVESTMENT_SECTORS[1],
    [sectorId]
  );

  const handleSectorChange = (nextSectorId: string) => {
    setSectorId(nextSectorId);
    setTalentHandoffBanner(null);
    const sec = INVESTMENT_SECTORS.find((s) => s.id === nextSectorId);
    if (sec) {
      const defCapex = sec.defaultProject.capexCr;
      setCapexCr(defCapex);
      setEnterpriseTier(defCapex <= 100 ? 'msme' : defCapex >= 500 ? 'mega' : 'large');
    }
  };

  const handleApplyTalentSiteToPolicyRoi = (
    nextDistrictId: string,
    nextSectorId: string,
    districtName: string,
    readinessScore: number
  ) => {
    onSelectDistrict(nextDistrictId);
    handleSectorChange(nextSectorId);
    const sec = INVESTMENT_SECTORS.find((s) => s.id === nextSectorId);
    setTalentHandoffBanner({
      districtName,
      sectorName: sec?.name ?? nextSectorId,
      readinessScore,
    });
    setViewMode('policy');
  };

  const handleTierChange = (tier: EnterpriseTier) => {
    setEnterpriseTier(tier);
    if (tier === 'msme' && capexCr > 100) setCapexCr(80);
    else if (tier === 'large' && (capexCr <= 100 || capexCr >= 500)) setCapexCr(260);
    else if (tier === 'mega' && capexCr < 500) setCapexCr(750);
  };

  const evaluation = useMemo(
    () =>
      evaluatePolicyIncentiveRoi(analytics, {
        districtId: selectedDistrictId,
        sectorId,
        capexCr,
        enterpriseTier,
        socialPriority,
      }),
    [analytics, selectedDistrictId, sectorId, capexCr, enterpriseTier, socialPriority]
  );

  const chartData = useMemo(() => {
    const top10 = evaluation.districtRankings.slice(0, 10);
    const hasSelected = top10.some((r) => r.districtId === evaluation.districtId);
    const rows = hasSelected
      ? top10
      : [
          ...top10.slice(0, 9),
          evaluation.districtRankings.find((r) => r.districtId === evaluation.districtId)!,
        ].filter(Boolean);

    return rows.map((r) => ({
      name:
        r.districtName.length > 14 ? `${r.districtName.slice(0, 13)}…` : r.districtName,
      fullName: r.districtName,
      preIrr: r.preIrrPct ?? 0,
      postIrr: r.postIrrPct ?? 0,
      upliftBps: r.irrUpliftBps,
      isSelected: r.districtId === evaluation.districtId,
    }));
  }, [evaluation]);

  const filteredRankings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evaluation.districtRankings.filter((row) => {
      if (corridorFilter !== 'all' && row.corridorId !== corridorFilter) return false;
      if (
        q &&
        !row.districtName.toLowerCase().includes(q) &&
        !row.corridorName.toLowerCase().includes(q) &&
        !row.corridorTag.toLowerCase().includes(q) &&
        !row.region.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [evaluation.districtRankings, corridorFilter, searchQuery]);

  const handleDownloadCsv = () => {
    const csv = policySiteSelectionToCsv(evaluation);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-policy-corridor-site-matrix-${evaluation.sectorId}-${evaluation.enterpriseTier}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="investment" />
      {/* Header & Segmented Mode Switch */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {viewMode === 'policy'
                ? 'AP Policy 4.0 Quantitative Simulator · VCIC / CBIC / HBIC Site Selection'
                : 'AP Human Capital & Skill Mission (2025–2035) · Female LFPR · STEM Retention & GCC Arbitrage'}
            </p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              {viewMode === 'policy'
                ? 'Policy Incentive ROI & Industrial Corridor Studio'
                : 'Human Capital, Skill-Demand & Workforce Dividend Studio'}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {viewMode === 'policy'
                ? 'Quantify pre- vs. post-incentive FCFF NPV, IRR uplift, and 10-year AP State Treasury Fiscal BCR across all 6 active Government of Andhra Pradesh policies and 26 districts.'
                : 'Model 26-district STEM & ITI talent pipelines, female workforce participation, Tier-1 metro cost arbitrage, and 10-year demographic GSDP dividends.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setViewMode('policy')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'policy'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Incentive ROI &amp; Corridors
              </button>
              <button
                type="button"
                onClick={() => setViewMode('workforce')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'workforce'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Workforce &amp; Skill Dividend
              </button>
            </div>

            {viewMode === 'policy' && (
              <>
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Site Matrix (.csv)
                </button>
                {onNavigate && (
                  <button
                    type="button"
                    onClick={() => onNavigate('investment')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Monte Carlo DCF
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {viewMode === 'workforce' ? (
        <WorkforceDividendPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
          onApplyTalentSiteToPolicyRoi={handleApplyTalentSiteToPolicyRoi}
        />
      ) : (
        <>
          {talentHandoffBanner && (
            <div className="bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800/70 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
              <div className="text-blue-900 dark:text-blue-200">
                <span className="font-semibold">Talent-Matched Site Loaded:</span> Evaluating{' '}
                <span className="font-medium">{talentHandoffBanner.sectorName}</span> in{' '}
                <span className="font-semibold">{talentHandoffBanner.districtName}</span> (Talent Readiness{' '}
                <span className="font-mono tabular-nums font-semibold">
                  {talentHandoffBanner.readinessScore.toFixed(1)}/100
                </span>
                ).
              </div>
              <button
                type="button"
                onClick={() => setTalentHandoffBanner(null)}
                className="text-blue-800 dark:text-blue-300 hover:underline font-medium whitespace-nowrap self-start sm:self-auto"
              >
                Dismiss
              </button>
            </div>
          )}

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Sector Selector */}
          <div>
            <label
              htmlFor="policy-roi-sector"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Target Investment Sector
            </label>
            <select
              id="policy-roi-sector"
              value={sectorId}
              onChange={(e) => handleSectorChange(e.target.value)}
              className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
            >
              {INVESTMENT_SECTORS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              WACC benchmark: <span className="font-mono tabular-nums">{selectedSector.defaultProject.discountRatePct}%</span> · {selectedSector.primaryCategory} sector
            </p>
          </div>

          {/* CAPEX Slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label
                htmlFor="policy-roi-capex"
                className="font-medium text-slate-700 dark:text-slate-300"
              >
                Project CAPEX Outlay
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatInrCrore(capexCr)}
              </span>
            </div>
            <input
              id="policy-roi-capex"
              type="range"
              min={20}
              max={2000}
              step={10}
              value={capexCr}
              onChange={(e) => setCapexCr(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
            <div className="mt-1 flex justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span>₹20 Cr</span>
              <span>₹1,000 Cr</span>
              <span>₹2,000 Cr</span>
            </div>
          </div>

          {/* Enterprise Tier */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Enterprise Scale Tier
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(['msme', 'large', 'mega'] as EnterpriseTier[]).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => handleTierChange(tier)}
                  className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    enterpriseTier === tier
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tier === 'msme' ? 'MSME' : tier === 'large' ? 'Large' : 'Mega'}
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {ENTERPRISE_TIER_META[enterpriseTier].capexHint}
            </p>
          </div>

          {/* Priority Category & Focus Context */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Incentive Category
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setSocialPriority('general')}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  socialPriority === 'general'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                General
              </button>
              <button
                type="button"
                onClick={() => setSocialPriority('women_sc_st')}
                className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  socialPriority === 'women_sc_st'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                Women / SC / ST
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
              Focus: <span className="font-medium text-slate-700 dark:text-slate-300">{evaluation.districtName}</span> · {evaluation.corridorName}
            </p>
          </div>
        </div>
      </section>

      {/* 4-Column Executive KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total AP Policy Package (PV)
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(evaluation.totalIncentivePvCr)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            {evaluation.subsidyShareOfCapexPct}% of CAPEX · {evaluation.policyItems.length} eligible polic{evaluation.policyItems.length === 1 ? 'y' : 'ies'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {evaluation.stackingCapApplied
              ? `Cumulative G.O. cap enforced at ${evaluation.stackingCapPct}%`
              : `Within ${evaluation.stackingCapPct}% state stacking ceiling`}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Project IRR Transformation
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {evaluation.postIncentive.irrPct !== null ? `${evaluation.postIncentive.irrPct}%` : 'N/A'}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            Pre: {evaluation.preIncentive.irrPct ?? 'N/A'}% · Uplift: +{evaluation.irrUpliftBps} bps
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {evaluation.bankabilityVerdict}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Post-Incentive FCFF NPV &amp; DSCR
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {formatInrCrore(evaluation.postIncentive.npvCr)}
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            NPV delta: +{formatInrCrore(evaluation.npvUpliftCr)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            After-Tax DSCR: {evaluation.preIncentive.avgDscr}x → {evaluation.postIncentive.avgDscr}x
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            AP Treasury 10-Yr Fiscal ROI
          </p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {evaluation.fiscalBcr}x BCR
          </p>
          <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 font-mono tabular-nums">
            Tax PV: {formatInrCrore(evaluation.treasuryRevenue10YrPvCr)} · Payback:{' '}
            {evaluation.treasuryPaybackYears !== null ? `${evaluation.treasuryPaybackYears} yrs` : '>10 yrs'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Est. Jobs: {evaluation.estimatedDirectJobs.toLocaleString('en-IN')} direct ·{' '}
            {evaluation.estimatedIndirectJobs.toLocaleString('en-IN')} indirect
          </p>
        </div>
      </section>

      {/* Main 2-Column Analytical Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Pre vs Post IRR Uplift Bar Chart */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Pre- vs. Post-Incentive Project IRR (%) — Top AP Sites
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {evaluation.sectorName} ({formatInrCrore(capexCr)}) · Hurdle WACC {selectedSector.defaultProject.discountRatePct}%
              </p>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span>Slate: Pre-Incentive</span>
              <span aria-hidden="true">·</span>
              <span className="text-blue-700 dark:text-blue-400 font-medium">Blue: Post-Policy 4.0</span>
            </div>
          </div>

          <div className="flex-1 min-h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 16, left: 0, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  height={52}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="%"
                  domain={[0, 'auto']}
                />
                <Tooltip
                  formatter={(value, name) => [
                    `${Number(value ?? 0).toFixed(2)}%`,
                    name === 'preIrr' ? 'Pre-Incentive IRR' : 'Post-Policy IRR',
                  ]}
                  labelFormatter={(label, payload) => {
                    const row = payload?.[0]?.payload as { fullName?: string; upliftBps?: number } | undefined;
                    return row?.fullName
                      ? `${row.fullName} (+${row.upliftBps ?? 0} bps)`
                      : String(label ?? '');
                  }}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                  }}
                />
                <ReferenceLine
                  y={selectedSector.defaultProject.discountRatePct}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  label={{
                    value: `WACC ${selectedSector.defaultProject.discountRatePct}%`,
                    position: 'insideTopRight',
                    fill: '#d97706',
                    fontSize: 11,
                  }}
                />
                <Bar dataKey="preIrr" name="preIrr" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="postIrr" name="postIrr" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Itemized AP Policy 4.0 Subsidy Schedule */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Itemized AP Policy 4.0 Incentive Package — {evaluation.districtName}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              IOS {evaluation.iosScore}/100 · Nearest Hub: {evaluation.nearestHubName} ({evaluation.nearestHubKm} km WGS84)
            </p>
          </div>

          {evaluation.policyItems.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-slate-500 dark:text-slate-400 py-8 text-center">
              No sector-specific state policy matched for this combination. Try adjusting the sector or enterprise tier.
            </div>
          ) : (
            <div className="flex-1 divide-y divide-slate-200 dark:divide-slate-800">
              {evaluation.policyItems.map((item) => (
                <div key={item.policyId} className="py-3 first:pt-1 last:pb-1 space-y-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                        <span className="font-mono text-blue-700 dark:text-blue-400 mr-1.5">
                          {item.policyId}
                        </span>
                        {item.title}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.keyMechanism}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                      {formatInrCrore(item.totalIncentivePvCr)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    <span>Cap Subsidy: ₹{item.capitalSubsidyCr} Cr</span>
                    <span aria-hidden="true">·</span>
                    <span>SGST PV: ₹{item.sgstReimbursementPvCr} Cr</span>
                    <span aria-hidden="true">·</span>
                    <span>Power/Land: ₹{item.powerLandReliefPvCr} Cr</span>
                    <span aria-hidden="true">·</span>
                    <span>Skill: ₹{item.skillEmploymentGrantCr} Cr</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Capital Subsidy + SGST</p>
              <p className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                ₹{evaluation.totalCapitalSubsidyCr} Cr + ₹{evaluation.totalSgstPvCr} Cr
              </p>
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Net AP Treasury Surplus (10-Yr)</p>
              <p className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                {evaluation.netFiscalSurplusCr >= 0 ? '+' : ''}
                {formatInrCrore(evaluation.netFiscalSurplusCr)}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Strategic Industrial Corridor Benchmark Grid */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Strategic Industrial Corridor Benchmarks ({evaluation.sectorName})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any corridor anchor district to inspect its exact policy package and financial uplift.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
          {evaluation.corridorBenchmarks.map((c) => {
            const isSelectedCorridor = c.corridorId === evaluation.corridorId;
            return (
              <div
                key={c.corridorId}
                className={`p-4 flex flex-col justify-between gap-3 ${
                  isSelectedCorridor
                    ? 'bg-blue-50/50 dark:bg-blue-950/20'
                    : 'bg-white dark:bg-slate-900'
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {c.corridorName}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {c.districtCount} districts · Avg IOS {c.avgIosScore}
                  </p>
                </div>

                <div className="space-y-1 text-xs font-mono tabular-nums">
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-sans">Avg Post-IRR</span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {c.avgPostIrrPct}% (+{c.avgIrrUpliftBps} bps)
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-sans">Avg Subsidy</span>
                    <span className="text-slate-700 dark:text-slate-300">{c.avgSubsidyPct}% CAPEX</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500 dark:text-slate-400 font-sans">Treasury BCR</span>
                    <span className="text-blue-700 dark:text-blue-400 font-medium">{c.avgFiscalBcr}x</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectDistrict(c.topDistrictId)}
                  className="w-full text-left pt-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-blue-700 dark:text-blue-400 hover:underline font-medium truncate"
                >
                  Anchor: {c.topDistrictName} ({c.topCompositeScore})
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* All-26-District Corridor Site-Selection Matrix */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              All-26-District Site-Selection &amp; Policy ROI Matrix
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ranked by Composite Site Score (42% IOS · 34% Post-IRR · 14% WGS84 Hub Access · 10% Treasury BCR).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter district or corridor..."
                aria-label="Filter site selection table"
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-48"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCorridorFilter('all')}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  corridorFilter === 'all'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                All (26)
              </button>
              {(['vcic', 'cbic', 'hbic_re', 'coastal_aqua', 'tribal_agro'] as StrategicCorridorId[]).map(
                (cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => setCorridorFilter(cid)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                      corridorFilter === cid
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    {cid === 'vcic'
                      ? 'VCIC'
                      : cid === 'cbic'
                      ? 'CBIC'
                      : cid === 'hbic_re'
                      ? 'HBIC / RE'
                      : cid === 'coastal_aqua'
                      ? 'Coastal'
                      : 'Tribal'}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Rank</th>
                <th className="py-2.5 px-3">District &amp; Corridor</th>
                <th className="py-2.5 px-3 text-right">IOS</th>
                <th className="py-2.5 px-3 text-right">Incentive PV</th>
                <th className="py-2.5 px-3 text-right">Pre → Post IRR</th>
                <th className="py-2.5 px-3 text-right">Post NPV</th>
                <th className="py-2.5 px-3 text-right">Treasury BCR</th>
                <th className="py-2.5 px-3">Nearest WGS84 Hub</th>
                <th className="py-2.5 pl-3 text-right">Site Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {filteredRankings.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-slate-500 dark:text-slate-400">
                    No districts match your corridor or search filter.
                  </td>
                </tr>
              ) : (
                filteredRankings.map((row) => {
                  const isActive = row.districtId === selectedDistrictId;
                  return (
                    <tr
                      key={row.districtId}
                      onClick={() => onSelectDistrict(row.districtId)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-blue-50/70 dark:bg-blue-950/30'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-slate-900 dark:text-slate-100">
                          {row.districtName}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {CORRIDOR_LABELS[row.corridorId]} · {row.eligiblePolicyIds.join(', ') || 'None'}
                        </p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {row.iosScore}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        ₹{row.totalIncentivePvCr} Cr
                        <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                          {row.subsidyShareOfCapexPct}% CAPEX
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">
                          {row.preIrrPct ?? '—'}%
                        </span>{' '}
                        →{' '}
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {row.postIrrPct ?? '—'}%
                        </span>
                        <span className="block text-[10px] text-blue-700 dark:text-blue-400">
                          +{row.irrUpliftBps} bps
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {formatInrCrore(row.postNpvCr)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-blue-700 dark:text-blue-400">
                        {row.fiscalBcr}x
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                        <span className="block truncate max-w-[190px]">{row.nearestHubName}</span>
                        <span className="font-mono tabular-nums text-[10px] text-slate-500 dark:text-slate-400">
                          {row.nearestHubKm} km · {row.nearestHubType}
                        </span>
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-50">
                        {row.compositeSiteScore}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          {evaluation.methodologyNote}
        </p>
      </section>
        </>
      )}
    </div>
  );
};
