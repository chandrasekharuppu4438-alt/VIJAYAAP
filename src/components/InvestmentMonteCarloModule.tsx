import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import type { ComputedDistrictAnalytics, FinancialProjectInput, MonteCarloConfig } from '../types/economic';
import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import {
  computeFinancialFeasibility,
  computeInvestmentOpportunityScore,
  formatInrCrore,
  runMonteCarloSimulation,
} from '../utils/analytics';
import { PortfolioFrontierPanel } from './PortfolioFrontierPanel';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { InvestmentGovernancePanel } from './investment/InvestmentGovernancePanel';

interface InvestmentMonteCarloModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

export const InvestmentMonteCarloModule: React.FC<InvestmentMonteCarloModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [invView, setInvView] = useState<'single-deal' | 'portfolio'>('single-deal');
  const [selectedSectorId, setSelectedSectorId] = useState<string>(INVESTMENT_SECTORS[0].id);
  const [projectInput, setProjectInput] = useState<FinancialProjectInput>(
    INVESTMENT_SECTORS[0].defaultProject
  );
  const [mcConfig, setMcConfig] = useState<MonteCarloConfig>({
    iterations: 1000,
    capexStdPct: 10,
    revenueStdPct: 12,
    opexStdPct: 8,
    discountRateRangePct: 1.5,
    seed: 2026,
  });

  const activeSector = useMemo(
    () => INVESTMENT_SECTORS.find((s) => s.id === selectedSectorId) ?? INVESTMENT_SECTORS[0],
    [selectedSectorId]
  );

  // Compute Top Districts by Sector-Specific Investment Opportunity Score (Chapter 26.4)
  const rankedOpportunities = useMemo(() => {
    return analytics
      .map((item) => ({
        item,
        ios: computeInvestmentOpportunityScore(item, activeSector),
      }))
      .sort((a, b) => b.ios - a.ios);
  }, [analytics, activeSector]);

  const financialResult = useMemo(() => computeFinancialFeasibility(projectInput), [projectInput]);

  const monteCarlo = useMemo(
    () => runMonteCarloSimulation(projectInput, mcConfig),
    [projectInput, mcConfig]
  );

  const handleSectorChange = (sectorId: string) => {
    setSelectedSectorId(sectorId);
    const sec = INVESTMENT_SECTORS.find((s) => s.id === sectorId);
    if (sec) {
      setProjectInput({ ...sec.defaultProject, districtId: selectedDistrictId });
    }
  };

  const handlePickDistrictForProject = (districtId: string) => {
    onSelectDistrict(districtId);
    setProjectInput((prev) => ({ ...prev, districtId }));
  };

  const updateProject = <K extends keyof FinancialProjectInput>(key: K, val: FinancialProjectInput[K]) => {
    setProjectInput((prev) => ({ ...prev, [key]: val }));
  };

  const activeDistrictName =
    analytics.find((a) => a.district.id === projectInput.districtId)?.district.name ?? 'Andhra Pradesh';

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="investment" />
      <InvestmentGovernancePanel
        analytics={analytics}
        selectedDistrictId={selectedDistrictId}
        projectInput={projectInput}
      />
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Investment Intelligence, Project Finance &amp; Risk · Chapters 26, 27 &amp; 29 · Assumption-Driven Screening
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Investment Opportunity Scoring, NPV/IRR &amp; Monte Carlo Simulator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setInvView('single-deal')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                invView === 'single-deal'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Single-Deal DCF &amp; MC
            </button>
            <button
              type="button"
              onClick={() => setInvView('portfolio')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                invView === 'portfolio'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Multi-District Portfolio (CVaR)
            </button>
          </div>

          {invView === 'single-deal' && (
            <>
              <label htmlFor="sector-select" className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Target Sector
              </label>
              <select
                id="sector-select"
                value={selectedSectorId}
                onChange={(e) => handleSectorChange(e.target.value)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                {INVESTMENT_SECTORS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {invView === 'portfolio' ? (
        <PortfolioFrontierPanel
          analytics={analytics}
          onInspectDeal={(distId, secId) => {
            onSelectDistrict(distId);
            setSelectedSectorId(secId);
            const sec = INVESTMENT_SECTORS.find((s) => s.id === secId);
            if (sec) {
              setProjectInput({ ...sec.defaultProject, districtId: distId });
            }
            setInvView('single-deal');
          }}
        />
      ) : (
      <>
      {/* Section 1: Sector Opportunity Ranking Matrix */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Top Districts for {activeSector.name} (Investment Opportunity Score)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Key screening indicators: {activeSector.keyIndicators.join(' · ')} — click any district to assign to the financial model
            </p>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {activeSector.primaryCategory} Sector · IOS (0–100)
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {rankedOpportunities.slice(0, 8).map((entry, idx) => {
            const isSel = entry.item.district.id === projectInput.districtId;
            return (
              <button
                key={entry.item.district.id}
                type="button"
                onClick={() => handlePickDistrictForProject(entry.item.district.id)}
                className={`text-left p-3.5 rounded-lg border transition-colors ${
                  isSel
                    ? 'border-blue-700 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">#{idx + 1}</span>
                  <span className="font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                    IOS {entry.ios}
                  </span>
                </div>
                <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {entry.item.district.name}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {entry.item.district.region} · Access {entry.item.accessibilityScore}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Financial Feasibility Engine (Chapter 27) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Input Assumptions (4 cols) */}
        <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Project Financial Assumptions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Location: {activeDistrictName} · User-editable model inputs
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="col-span-2">
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Project Name</label>
              <input
                type="text"
                value={projectInput.projectName}
                onChange={(e) => updateProject('projectName', e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">CAPEX (₹ Cr)</label>
              <input
                type="number"
                min={5}
                max={5000}
                value={projectInput.capexCr}
                onChange={(e) => updateProject('capexCr', Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Base Revenue (₹ Cr/yr)</label>
              <input
                type="number"
                min={5}
                max={5000}
                value={projectInput.annualRevenueCr}
                onChange={(e) => updateProject('annualRevenueCr', Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Base OPEX (₹ Cr/yr)</label>
              <input
                type="number"
                min={1}
                max={4500}
                value={projectInput.annualOpexCr}
                onChange={(e) => updateProject('annualOpexCr', Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Discount Rate / WACC (%)</label>
              <input
                type="number"
                min={5}
                max={25}
                step={0.5}
                value={projectInput.discountRatePct}
                onChange={(e) => updateProject('discountRatePct', Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Capacity Utilisation (%)</label>
              <input
                type="number"
                min={40}
                max={100}
                value={projectInput.capacityUtilisationPct}
                onChange={(e) =>
                  updateProject('capacityUtilisationPct', Math.min(100, Math.max(20, Number(e.target.value))))
                }
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Debt Share (%)</label>
              <input
                type="number"
                min={0}
                max={85}
                value={projectInput.debtSharePct}
                onChange={(e) => updateProject('debtSharePct', Math.min(85, Math.max(0, Number(e.target.value))))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Project Life (Years)</label>
              <input
                type="number"
                min={5}
                max={20}
                value={projectInput.projectLifeYears}
                onChange={(e) =>
                  updateProject('projectLifeYears', Math.min(20, Math.max(5, Number(e.target.value))))
                }
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-slate-600 dark:text-slate-400 mb-1">Annual Rev. Growth (%)</label>
              <input
                type="number"
                min={0}
                max={15}
                step={0.5}
                value={projectInput.revenueGrowthPct}
                onChange={(e) => updateProject('revenueGrowthPct', Number(e.target.value))}
                className="w-full px-3 py-1.5 font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800 leading-relaxed">
            Methodology &amp; Disclaimer (Ch. 27.8): NPV/IRR discount unlevered Free Cash Flow to Firm (FCFF) at WACC; DSCR uses after-tax CFADS. Outputs are assumption-dependent screening estimates, not financial advice.
          </p>
        </div>

        {/* Right: KPI Strip + Cash Flow Schedule Chart (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Net Present Value (NPV)</p>
              <p
                className={`mt-1.5 text-xl font-bold font-mono tabular-nums ${
                  financialResult.npvCr >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {formatInrCrore(financialResult.npvCr)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {financialResult.npvCr >= 0 ? 'Positive value creation' : 'Below hurdle rate'}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Internal Rate of Return</p>
              <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {financialResult.irrPct !== null ? `${financialResult.irrPct.toFixed(1)}%` : 'N/A'}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Hurdle: {projectInput.discountRatePct}%
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Simple Payback Period</p>
              <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {financialResult.simplePaybackYears !== null
                  ? `${financialResult.simplePaybackYears} yrs`
                  : `>${projectInput.projectLifeYears} yrs`}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                Disc.: {financialResult.discountedPaybackYears ?? `>${projectInput.projectLifeYears}`} yrs
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <p className="text-xs text-slate-500 dark:text-slate-400">Avg. DSCR &amp; Margin</p>
              <p className="mt-1.5 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {financialResult.avgDscr}x
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                EBITDA Margin: {financialResult.operatingMarginPct}%
              </p>
            </div>
          </div>

          {/* Cash Flow Chart */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              Annual Net Cash Flow &amp; Cumulative Recovery Curve (₹ Crore)
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={financialResult.cashFlows} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis dataKey="year" tickFormatter={(y) => `Yr ${y}`} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(val: unknown) => `₹${val} Cr`}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <ReferenceLine y={0} stroke="#64748b" />
                  <Bar dataKey="netCashFlowCr" name="Annual Net CF (₹ Cr)" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                  <Line
                    type="monotone"
                    dataKey="cumulativeCfCr"
                    name="Cumulative CF (₹ Cr)"
                    stroke="#059669"
                    strokeWidth={2.2}
                    dot={{ r: 2.5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Section 3: Monte Carlo Uncertainty Simulation (Chapter 29) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Monte Carlo Investment Risk Simulation ({mcConfig.iterations.toLocaleString('en-IN')} Iterations · Seed #{mcConfig.seed})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Correlated stochastic sampling of CAPEX (±{mcConfig.capexStdPct}% σ), Revenue (±{mcConfig.revenueStdPct}% σ), OPEX (±{mcConfig.opexStdPct}% σ), and Discount Rate (±{mcConfig.discountRateRangePct}%).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMcConfig((prev) => ({ ...prev, seed: prev.seed + 17 }))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Resample Seed
          </button>
        </div>

        {/* Volatility Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Revenue Volatility (σ)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">±{mcConfig.revenueStdPct}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={25}
              value={mcConfig.revenueStdPct}
              onChange={(e) => setMcConfig((p) => ({ ...p, revenueStdPct: Number(e.target.value) }))}
              className="w-full accent-blue-700"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">CAPEX Escalation (σ)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">±{mcConfig.capexStdPct}%</span>
            </div>
            <input
              type="range"
              min={3}
              max={22}
              value={mcConfig.capexStdPct}
              onChange={(e) => setMcConfig((p) => ({ ...p, capexStdPct: Number(e.target.value) }))}
              className="w-full accent-blue-700"
            />
          </div>
          <div>
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">OPEX Inflation (σ)</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">±{mcConfig.opexStdPct}%</span>
            </div>
            <input
              type="range"
              min={3}
              max={20}
              value={mcConfig.opexStdPct}
              onChange={(e) => setMcConfig((p) => ({ ...p, opexStdPct: Number(e.target.value) }))}
              className="w-full accent-blue-700"
            />
          </div>
          <div className="flex items-center justify-between bg-slate-50 dark:bg-slate-950 rounded-lg px-3.5 py-2 border border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block">P(NPV &gt; 0)</span>
              <span
                className={`text-lg font-bold font-mono tabular-nums ${
                  monteCarlo.probPositivePct >= 70
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : monteCarlo.probPositivePct >= 45
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {monteCarlo.probPositivePct}%
              </span>
            </div>
            <div className="text-right font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
              <p>P10: ₹{Math.round(monteCarlo.p10NpvCr)} Cr</p>
              <p>P50: ₹{Math.round(monteCarlo.medianNpvCr)} Cr</p>
              <p>P90: ₹{Math.round(monteCarlo.p90NpvCr)} Cr</p>
            </div>
          </div>
        </div>

        {/* Histogram & Tornado Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              Simulated NPV Probability Distribution (Blue = Positive NPV · Crimson = Negative NPV)
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monteCarlo.histogram} margin={{ top: 6, right: 8, left: -16, bottom: 24 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                  <XAxis dataKey="binLabel" tick={{ fontSize: 10, fill: '#64748b' }} angle={-28} textAnchor="end" interval={1} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                    formatter={(v: unknown) => [`${v} runs`, 'Frequency']}
                  />
                  <Bar dataKey="count" radius={[2, 2, 0, 0]}>
                    {monteCarlo.histogram.map((b, i) => (
                      <Cell key={i} fill={b.isPositive ? '#1d4ed8' : '#dc2626'} fillOpacity={0.82} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
              One-Way Sensitivity Breakdown (Δ NPV in ₹ Crore)
            </p>
            <div className="space-y-3 pt-2">
              {(() => {
                const maxAbsSwing = Math.max(
                  1,
                  ...monteCarlo.tornado.flatMap((r) => [Math.abs(r.lowImpactCr), Math.abs(r.highImpactCr)])
                );
                return monteCarlo.tornado.map((row) => {
                  const lowPct = Math.min(100, (Math.abs(row.lowImpactCr) / maxAbsSwing) * 100);
                  const highPct = Math.min(100, (Math.abs(row.highImpactCr) / maxAbsSwing) * 100);
                  return (
                    <div key={row.factor} className="space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-700 dark:text-slate-300 font-medium">{row.factor}</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {row.lowImpactCr} Cr / +{row.highImpactCr} Cr
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 h-2.5">
                        <div className="flex justify-end bg-slate-100 dark:bg-slate-800 rounded-l overflow-hidden">
                          <div className="bg-red-600/80 h-full" style={{ width: `${lowPct.toFixed(1)}%` }} />
                        </div>
                        <div className="flex justify-start bg-slate-100 dark:bg-slate-800 rounded-r overflow-hidden">
                          <div className="bg-emerald-600/80 h-full" style={{ width: `${highPct.toFixed(1)}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
