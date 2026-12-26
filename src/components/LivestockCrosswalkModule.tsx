import React, { useMemo, useState } from 'react';
import { BarChart3, Droplets } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { DISTRICT_CROSSWALK, HISTORICAL_LIVESTOCK_13 } from '../data/apSupplemental';
import { DairyValueChainPanel } from './DairyValueChainPanel';

interface LivestockCrosswalkModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

type LivestockView = 'cattle' | 'buffalo' | 'total' | 'density';

export const LivestockCrosswalkModule: React.FC<LivestockCrosswalkModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const [workspaceView, setWorkspaceView] = useState<'census' | 'dairy'>('census');
  const [viewMode, setViewMode] = useState<LivestockView>('total');
  const [regionFilter, setRegionFilter] = useState<'All' | 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema'>('All');

  const computedRows = useMemo(() => {
    return HISTORICAL_LIVESTOCK_13.filter(
      (r) => regionFilter === 'All' || r.region === regionFilter
    ).map((r) => {
      const total2007 = r.cattle2007 + r.buffalo2007;
      const total2019 = r.cattle2019 + r.buffalo2019;
      const cattleGrowthPct = ((r.cattle2019 - r.cattle2007) / r.cattle2007) * 100;
      const buffaloGrowthPct = ((r.buffalo2019 - r.buffalo2007) / r.buffalo2007) * 100;
      const totalGrowthPct = ((total2019 - total2007) / total2007) * 100;
      const cagr12Yr = (Math.pow(total2019 / total2007, 1 / 12) - 1) * 100;
      const density2007 = total2007 / r.areaSqKm;
      const density2019 = total2019 / r.areaSqKm;
      const cattleShare2019 = (r.cattle2019 / total2019) * 100;
      const buffaloShare2019 = (r.buffalo2019 / total2019) * 100;

      return {
        ...r,
        shortName: r.oldDistrictName.replace(' (Original)', '').replace('SPSR ', ''),
        total2007,
        total2019,
        cattleGrowthPct,
        buffaloGrowthPct,
        totalGrowthPct,
        cagr12Yr,
        density2007: Number(density2007.toFixed(1)),
        density2019: Number(density2019.toFixed(1)),
        cattleShare2019: Number(cattleShare2019.toFixed(1)),
        buffaloShare2019: Number(buffaloShare2019.toFixed(1)),
      };
    });
  }, [regionFilter]);

  const totals = useMemo(() => {
    const c07 = computedRows.reduce((s, r) => s + r.cattle2007, 0);
    const c19 = computedRows.reduce((s, r) => s + r.cattle2019, 0);
    const b07 = computedRows.reduce((s, r) => s + r.buffalo2007, 0);
    const b19 = computedRows.reduce((s, r) => s + r.buffalo2019, 0);
    const area = computedRows.reduce((s, r) => s + r.areaSqKm, 0);
    return {
      c07,
      c19,
      b07,
      b19,
      t07: c07 + b07,
      t19: c19 + b19,
      density19: area > 0 ? (c19 + b19) / area : 0,
      cattlePctChange: c07 > 0 ? ((c19 - c07) / c07) * 100 : 0,
      buffaloPctChange: b07 > 0 ? ((b19 - b07) / b07) * 100 : 0,
    };
  }, [computedRows]);

  const chartData = useMemo(() => {
    return computedRows.map((r) => {
      if (viewMode === 'cattle') {
        return { name: r.shortName, y2007: Math.round(r.cattle2007 / 1000), y2019: Math.round(r.cattle2019 / 1000) };
      }
      if (viewMode === 'buffalo') {
        return { name: r.shortName, y2007: Math.round(r.buffalo2007 / 1000), y2019: Math.round(r.buffalo2019 / 1000) };
      }
      if (viewMode === 'density') {
        return { name: r.shortName, y2007: r.density2007, y2019: r.density2019 };
      }
      return { name: r.shortName, y2007: Math.round(r.total2007 / 1000), y2019: Math.round(r.total2019 / 1000) };
    });
  }, [computedRows, viewMode]);

  const unitLabel = viewMode === 'density' ? 'Head / km²' : 'Thousands (Head)';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Historical Livestock Study, Crosswalk &amp; Dairy Value-Chain · Chapters 9 &amp; 10 · 13 Original → 26 Reorganised Districts
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Livestock Census, Boundary Harmonisation &amp; Dairy Value-Chain
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setWorkspaceView('census')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'census'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Census (13) &amp; Crosswalk
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceView('dairy')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                workspaceView === 'dairy'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Droplets className="w-3.5 h-3.5" />
              Dairy Value-Chain (26)
            </button>
          </div>

          {workspaceView === 'census' && (
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
              {(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'] as const).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setRegionFilter(reg)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    regionFilter === reg
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {workspaceView === 'dairy' ? (
        <DairyValueChainPanel
          analytics={analytics}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={onSelectDistrict}
        />
      ) : (
        <>
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Combined Cattle &amp; Buffalo (2019)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {(totals.t19 / 1e6).toFixed(2)} M
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            2007 Baseline: {(totals.t07 / 1e6).toFixed(2)} M
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Cattle Population (2019)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {(totals.c19 / 1e6).toFixed(2)} M
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            2007–2019 Change: {totals.cattlePctChange >= 0 ? '+' : ''}
            {totals.cattlePctChange.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Buffalo Population (2019)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
            {(totals.b19 / 1e6).toFixed(2)} M
          </p>
          <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            2007–2019 Change: {totals.buffaloPctChange >= 0 ? '+' : ''}
            {totals.buffaloPctChange.toFixed(1)}%
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mean Livestock Density (2019)</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
            {totals.density19.toFixed(1)} / km²
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Original 13-district geography preserved
          </p>
        </div>
      </div>

      {/* Comparative Chart */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              2007 vs 2019 Livestock Census Comparison ({unitLabel})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Non-disaggregated historical analysis respecting Chapter 10.6 boundary integrity rules
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
            {(
              [
                { id: 'total', label: 'Combined' },
                { id: 'cattle', label: 'Cattle' },
                { id: 'buffalo', label: 'Buffalo' },
                { id: 'density', label: 'Density / km²' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 16, left: -6, bottom: 32 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
              <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} angle={-22} textAnchor="end" interval={0} height={48} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  border: '1px solid #334155',
                  borderRadius: '8px',
                  color: '#f8fafc',
                  fontSize: '12px',
                }}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="y2007" name={`2007 Census (${unitLabel})`} fill="#94a3b8" radius={[3, 3, 0, 0]} />
              <Bar dataKey="y2019" name={`2019 Census (${unitLabel})`} fill="#1d4ed8" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Statistical Metrics Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            District-Wise Livestock Metrics, Density &amp; 12-Year CAGR (Chapter 9.5)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Formulas: L = C + B · CAGR = (P₂₀₁₉ / P₂₀₀₇)^(1/12) − 1 · Density D = P / Area(km²)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Original District (13)</th>
                <th className="py-3 px-4 text-right">Cattle 2007</th>
                <th className="py-3 px-4 text-right">Cattle 2019</th>
                <th className="py-3 px-4 text-right">Buffalo 2007</th>
                <th className="py-3 px-4 text-right">Buffalo 2019</th>
                <th className="py-3 px-4 text-right">Total 2019</th>
                <th className="py-3 px-4 text-right">12-Yr CAGR</th>
                <th className="py-3 px-4 text-right">Density (2019)</th>
                <th className="py-3 px-4 text-right">Cattle / Buffalo Share</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {computedRows.map((row) => (
                <tr key={row.oldDistrictId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                    {row.shortName}
                    <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      {row.region}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.cattle2007.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {row.cattle2019.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.buffalo2007.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {row.buffalo2019.toLocaleString('en-IN')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                    {row.total2019.toLocaleString('en-IN')}
                  </td>
                  <td
                    className={`py-2.5 px-4 text-right font-mono tabular-nums font-medium ${
                      row.cagr12Yr >= 0 ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {row.cagr12Yr >= 0 ? '+' : ''}
                    {row.cagr12Yr.toFixed(2)}%
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400 font-medium">
                    {row.density2019} / km²
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                    {row.cattleShare2019}% / {row.buffaloShare2019}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 13-to-26 District Boundary Harmonisation Crosswalk (Chapter 10.5) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
            Historical-to-Current District Boundary Crosswalk (13 → 26 Reorganisation)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Effective 4 April 2022 · Historical livestock counts are retained at original 13-district granularity unless mandal-level allocation tables are verified (Chapter 10.6).
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-600 dark:text-slate-400">
                <th className="py-3 px-4">Mapping ID</th>
                <th className="py-3 px-4">Historical District (Pre-2022)</th>
                <th className="py-3 px-4">Current Successor Districts (26-District Structure)</th>
                <th className="py-3 px-4">Mandal Coverage</th>
                <th className="py-3 px-4">Allocation Method</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {DISTRICT_CROSSWALK.map((cw) => (
                <tr key={cw.mappingId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {cw.mappingId}
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                    {cw.oldDistrictName}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">
                    {cw.successorDistricts.join(' · ')}
                  </td>
                  <td className="py-2.5 px-4 font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {cw.mandalsTransferred}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{cw.allocationMethod}</td>
                  <td
                    className={`py-2.5 px-4 font-medium whitespace-nowrap ${
                      cw.verificationStatus === 'Verified Official'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {cw.verificationStatus}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
    </div>
  );
};
