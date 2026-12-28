import React from 'react';
import type { DistrictEconomicMetricKey } from '../../gis/spatialStatsTypes';
import type { GisSpatialStatsResponse } from '../../services/gisApi';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface SpatialStatisticsPanelProps {
  indicator: DistrictEconomicMetricKey;
  onChangeIndicator: (ind: DistrictEconomicMetricKey) => void;
  weightingMethod: 'knn' | 'distance-band' | 'inverse-distance';
  onChangeWeightingMethod: (m: 'knn' | 'distance-band' | 'inverse-distance') => void;
  permutations: number;
  onChangePermutations: (p: number) => void;
  alpha: number;
  onChangeAlpha: (a: number) => void;
  loading: boolean;
  error: string | null;
  data: GisSpatialStatsResponse | null;
  onRun: () => void;
  onSelectDistrict: (id: string) => void;
}

const INDICATOR_OPTIONS: Array<{ value: DistrictEconomicMetricKey; label: string }> = [
  { value: 'dei', label: 'District Economic Index (DEI)' },
  { value: 'gddp', label: 'GDDP (Current Prices)' },
  { value: 'nddp', label: 'NDDP (Current Prices)' },
  { value: 'pci', label: 'Per Capita Income' },
  { value: 'agriculture', label: 'Agriculture Share (%)' },
  { value: 'livestock', label: 'Livestock Density Index' },
  { value: 'accessibility', label: 'Accessibility Score' },
  { value: 'investment', label: 'Infrastructure Sub-Score' },
  { value: 'risk', label: 'Composite Economic Risk' },
];

export const SpatialStatisticsPanel: React.FC<SpatialStatisticsPanelProps> = ({
  indicator,
  onChangeIndicator,
  weightingMethod,
  onChangeWeightingMethod,
  permutations,
  onChangePermutations,
  alpha,
  onChangeAlpha,
  loading,
  error,
  data,
  onRun,
  onSelectDistrict,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Spatial Statistics Lab (Global Moran&apos;s I, LISA &amp; Getis-Ord Gi*)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Permutation-based exploratory spatial autocorrelation with Benjamini-Hochberg FDR adjustment.
          </p>
        </div>
        <button
          type="button"
          onClick={onRun}
          disabled={loading}
          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
        >
          {loading ? 'Running Permutations...' : 'Run Spatial Analysis'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Indicator</span>
          <select
            value={indicator}
            onChange={(e) => onChangeIndicator(e.target.value as DistrictEconomicMetricKey)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {INDICATOR_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Spatial Weights</span>
          <select
            value={weightingMethod}
            onChange={(e) =>
              onChangeWeightingMethod(e.target.value as 'knn' | 'distance-band' | 'inverse-distance')
            }
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value="knn">K-Nearest Neighbours (K=4)</option>
            <option value="distance-band">Distance Band (150 km)</option>
            <option value="inverse-distance">Inverse Distance (1/d)</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Permutations</span>
          <select
            value={permutations}
            onChange={(e) => onChangePermutations(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value={199}>199 permutations</option>
            <option value={499}>499 permutations</option>
            <option value={999}>999 permutations</option>
          </select>
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">Significance (α)</span>
          <select
            value={alpha}
            onChange={(e) => onChangeAlpha(Number(e.target.value))}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            <option value={0.01}>α = 0.01</option>
            <option value={0.05}>α = 0.05 (FDR)</option>
            <option value={0.1}>α = 0.10</option>
          </select>
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {!data && !loading && !error && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Select an indicator and click <strong>Run Spatial Analysis</strong> to compute Global Moran&apos;s I, LISA clusters, and Getis-Ord Gi* hotspots.
        </p>
      )}

      {data && (
        <div className="space-y-4">
          <GisProvenanceBadge
            classification={data.provenance.classification}
            referenceYear={data.provenance.referenceYear}
            methodLabel={data.weightsSummary.distanceNote}
          />

          {data.globalMoran && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">Global Moran&apos;s I</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                  {data.globalMoran.moransI?.toFixed(4) ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">Expected E[I]</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                  {data.globalMoran.expectedI?.toFixed(4) ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">Z-Score / Pseudo-p</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                  {data.globalMoran.zScore?.toFixed(2) ?? 'N/A'} / p={data.globalMoran.pseudoPValue?.toFixed(3) ?? 'N/A'}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                <p className="text-slate-500 dark:text-slate-400">LISA Clusters (HH/LL/NS)</p>
                <p className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
                  {data.lisa?.clusterCounts.HH ?? 0} / {data.lisa?.clusterCounts.LL ?? 0} / {data.lisa?.clusterCounts.NS ?? 0}
                </p>
              </div>
            </div>
          )}

          {data.globalMoran && (
            <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
              <p className="font-semibold text-slate-800 dark:text-slate-200">
                {data.globalMoran.interpretation}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                {data.globalMoran.limitations.join(' ')}
              </p>
            </div>
          )}

          {data.lisa && data.giStar && (
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg max-h-64">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 sticky top-0">
                  <tr>
                    <th className="px-3 py-2">District</th>
                    <th className="px-3 py-2 text-right">Local I</th>
                    <th className="px-3 py-2">LISA (FDR p)</th>
                    <th className="px-3 py-2 text-right">Gi* Z-Score</th>
                    <th className="px-3 py-2">Hotspot (FDR p)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.lisa.units.map((u, idx) => {
                    const gi = data.giStar?.units[idx];
                    return (
                      <tr
                        key={u.id}
                        onClick={() => onSelectDistrict(u.id)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                      >
                        <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100">
                          {u.id}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">{u.localI.toFixed(3)}</td>
                        <td className="px-3 py-1.5 font-mono">
                          {u.clusterType} ({u.bhAdjustedPValue.toFixed(3)})
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono">
                          {gi ? gi.giStarZScore.toFixed(3) : '—'}
                        </td>
                        <td className="px-3 py-1.5 font-mono">
                          {gi ? `${gi.hotspotType} (${gi.bhAdjustedPValue.toFixed(3)})` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
