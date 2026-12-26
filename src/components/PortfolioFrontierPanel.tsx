import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, RotateCcw } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { formatInrCrore } from '../utils/analytics';
import {
  AP_FLAGSHIP_DEAL_SLATE,
  optimizeApInvestmentPortfolio,
  PORTFOLIO_STRATEGY_META,
  portfolioTearSheetToCsv,
  type PortfolioStrategy,
} from '../utils/portfolioOptimizer';

interface PortfolioFrontierPanelProps {
  analytics: ComputedDistrictAnalytics[];
  onInspectDeal: (districtId: string, sectorId: string) => void;
}

export const PortfolioFrontierPanel: React.FC<PortfolioFrontierPanelProps> = ({
  analytics,
  onInspectDeal,
}) => {
  const [strategy, setStrategy] = useState<PortfolioStrategy>('max_sharpe');
  const [totalCapitalCr, setTotalCapitalCr] = useState<number>(1500);
  const [maxSingleDealPct, setMaxSingleDealPct] = useState<number>(32);
  const [includePolicyIncentives, setIncludePolicyIncentives] = useState<boolean>(true);
  const [selectedDealIds, setSelectedDealIds] = useState<string[]>(() =>
    AP_FLAGSHIP_DEAL_SLATE.map((d) => d.dealId)
  );

  const toggleDeal = (dealId: string) => {
    setSelectedDealIds((prev) => {
      if (prev.includes(dealId)) {
        if (prev.length <= 3) return prev; // minimum 3 deals required
        return prev.filter((id) => id !== dealId);
      }
      return [...prev, dealId];
    });
  };

  const resetDefaults = () => {
    setStrategy('max_sharpe');
    setTotalCapitalCr(1500);
    setMaxSingleDealPct(32);
    setIncludePolicyIncentives(true);
    setSelectedDealIds(AP_FLAGSHIP_DEAL_SLATE.map((d) => d.dealId));
  };

  const portfolio = useMemo(
    () =>
      optimizeApInvestmentPortfolio(analytics, {
        totalCapitalCr,
        strategy,
        includePolicyIncentives,
        maxSingleDealPct,
        riskFreeRatePct: 7.2,
        selectedDealIds,
        simulations: 2000,
      }),
    [analytics, totalCapitalCr, strategy, includePolicyIncentives, maxSingleDealPct, selectedDealIds]
  );

  const handleExportCsv = () => {
    const csv = portfolioTearSheetToCsv(portfolio);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-investment-portfolio-${portfolio.strategy}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Control Strip */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-3xl">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Markowitz Efficient Frontier · Spatial-Sectoral Covariance Matrix · 2,000-Trial Cholesky CVaR-95%
            </p>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Multi-District AP Investment Portfolio Optimizer
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {PORTFOLIO_STRATEGY_META[strategy].description}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Tear-Sheet (.csv)
            </button>
          </div>
        </div>

        {/* Strategy & Levers */}
        <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
          <div className="lg:col-span-5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Optimization Strategy
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              {(
                ['max_sharpe', 'min_variance', 'risk_parity', 'balanced_corridor'] as PortfolioStrategy[]
              ).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStrategy(s)}
                  className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                    strategy === s
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {s === 'max_sharpe'
                    ? 'Max Sharpe'
                    : s === 'min_variance'
                    ? 'Min Variance'
                    : s === 'risk_parity'
                    ? 'Risk Parity'
                    : 'Balanced'}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="port-capital" className="font-medium text-slate-700 dark:text-slate-300">
                Fund Capital
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {formatInrCrore(totalCapitalCr)}
              </span>
            </div>
            <input
              id="port-capital"
              type="range"
              min={200}
              max={10000}
              step={100}
              value={totalCapitalCr}
              onChange={(e) => setTotalCapitalCr(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div className="lg:col-span-2">
            <div className="flex justify-between text-xs mb-1">
              <label htmlFor="port-cap" className="font-medium text-slate-700 dark:text-slate-300">
                Single-Deal Cap
              </label>
              <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                {maxSingleDealPct}%
              </span>
            </div>
            <input
              id="port-cap"
              type="range"
              min={20}
              max={55}
              step={1}
              value={maxSingleDealPct}
              onChange={(e) => setMaxSingleDealPct(Number(e.target.value))}
              className="w-full accent-blue-700 cursor-pointer"
            />
          </div>

          <div className="lg:col-span-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              AP Policy 4.0
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIncludePolicyIncentives(true)}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  includePolicyIncentives
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Included
              </button>
              <button
                type="button"
                onClick={() => setIncludePolicyIncentives(false)}
                className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                  !includePolicyIncentives
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Pre-Sub
              </button>
            </div>
          </div>
        </div>

        {/* Active Deal Slate Selector */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
            Investable Flagship Deal Slate ({selectedDealIds.length} of {AP_FLAGSHIP_DEAL_SLATE.length} active · minimum 3 required)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {AP_FLAGSHIP_DEAL_SLATE.map((deal) => {
              const active = selectedDealIds.includes(deal.dealId);
              return (
                <button
                  key={deal.dealId}
                  type="button"
                  onClick={() => toggleDeal(deal.dealId)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
                    active
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {deal.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4-Column Portfolio KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Expected Portfolio IRR</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            {portfolio.expectedPortfolioIrrPct}%
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Est. Annual Value: {formatInrCrore(portfolio.expectedAnnualReturnCr)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            {portfolio.includePolicyIncentives
              ? 'Includes AP Policy 4.0 IRR uplift'
              : 'Pre-subsidy standalone deal returns'}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Volatility &amp; Sharpe Ratio</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {portfolio.sharpeRatio} Sharpe
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Correlated Vol (σ): {portfolio.portfolioVolatilityPct}% · Rf {portfolio.riskFreeRatePct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Spatial Diversification Ratio: {portfolio.diversificationRatio}×
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tail Risk (Cholesky CVaR-95%)</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {portfolio.cvar95IrrPct}% IRR
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            5th-Pct VaR: {portfolio.var95IrrPct}% · Tail Avg: {portfolio.cvar95IrrPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            Prob(IRR &ge; 11.7% Hurdle): {portfolio.probBeatHurdlePct}%
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Corridor Spread &amp; Employment</p>
          <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {portfolio.estimatedTotalDirectJobs.toLocaleString('en-IN')} Jobs
          </p>
          <p className="mt-1.5 text-xs font-mono tabular-nums text-slate-600 dark:text-slate-400">
            Corridor HHI: {portfolio.corridorHhi} (lower = broader spread)
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Capital: {formatInrCrore(portfolio.totalCapitalCr)} across {portfolio.allocations.length} deals
          </p>
        </div>
      </section>

      {/* 2-Column Visual Split */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        {/* Left: Markowitz Efficient Frontier */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Markowitz Mean-Variance Efficient Frontier
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Expected Portfolio IRR (%) vs. Correlated Volatility (σ%) · Active strategy marked in amber
            </p>
          </div>
          <div className="flex-1 min-h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={portfolio.efficientFrontier}
                margin={{ top: 12, right: 18, left: 0, bottom: 10 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="volatilityPct"
                  type="number"
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="%"
                  name="Volatility"
                />
                <YAxis
                  dataKey="expectedIrrPct"
                  type="number"
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  unit="%"
                  name="Expected IRR"
                />
                <Tooltip
                  formatter={(val, name) => [
                    `${Number(val ?? 0).toFixed(2)}%`,
                    name === 'expectedIrrPct' ? 'Expected Portfolio IRR' : String(name ?? ''),
                  ]}
                  labelFormatter={(label) => `Correlated Volatility: ${Number(label ?? 0).toFixed(2)}%`}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Line
                  type="monotone"
                  dataKey="expectedIrrPct"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#1d4ed8' }}
                />
                <ReferenceDot
                  x={portfolio.portfolioVolatilityPct}
                  y={portfolio.expectedPortfolioIrrPct}
                  r={6}
                  fill="#d97706"
                  stroke="#ffffff"
                  strokeWidth={2}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Right: Correlated Cholesky Return Histogram */}
        <div className="xl:col-span-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Correlated Cholesky Monte Carlo Return Distribution (2,000 Trials)
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Green: &ge;11.7% institutional hurdle · Amber: below hurdle · VaR-95%: {portfolio.var95IrrPct}%
            </p>
          </div>
          <div className="flex-1 min-h-[270px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={portfolio.returnHistogram}
                margin={{ top: 12, right: 12, left: 0, bottom: 18 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                <XAxis
                  dataKey="binLabel"
                  tick={{ fontSize: 10, fill: '#64748b' }}
                  angle={-25}
                  textAnchor="end"
                  interval={1}
                  height={42}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val) => [`${Number(val ?? 0)} trials`, 'Simulated Frequency']}
                  contentStyle={{ borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {portfolio.returnHistogram.map((bin, idx) => (
                    <Cell key={idx} fill={bin.isAboveHurdle ? '#16a34a' : '#d97706'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* Optimal Multi-District Portfolio Allocation Table */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Optimal Portfolio Weights &amp; Marginal Risk Contributions ({portfolio.strategyLabel})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click any opportunity row to load that district and sector into the Single-Deal DCF &amp; Tornado Simulator.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-2.5 pr-3">Flagship Opportunity</th>
                <th className="py-2.5 px-3">District &amp; Corridor</th>
                <th className="py-2.5 px-3 text-right">Optimal Weight</th>
                <th className="py-2.5 px-3 text-right">Capital Deployed</th>
                <th className="py-2.5 px-3 text-right">Expected IRR</th>
                <th className="py-2.5 px-3 text-right">Standalone σ</th>
                <th className="py-2.5 px-3 text-right">Risk Share</th>
                <th className="py-2.5 pl-3 text-right">Est. Annual Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {portfolio.allocations.map((row) => (
                <tr
                  key={row.dealId}
                  onClick={() => onInspectDeal(row.districtId, row.sectorId)}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">{row.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.sectorName}</p>
                  </td>
                  <td className="py-2.5 px-3">
                    <p className="text-slate-800 dark:text-slate-200">{row.districtName}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">{row.corridorName}</p>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-blue-700 dark:text-blue-400">
                    {row.weightPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatInrCrore(row.allocatedCapitalCr)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                    {row.expectedIrrPct}%
                    {row.policyUpliftBps > 0 && (
                      <span className="block text-[10px] font-normal text-slate-500 dark:text-slate-400">
                        +{row.policyUpliftBps} bps policy
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.standaloneVolPct}%
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.riskContributionPct.toFixed(1)}%
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                    {formatInrCrore(row.expectedAnnualValueCr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
          {portfolio.methodologyNote}
        </p>
      </section>
    </div>
  );
};
