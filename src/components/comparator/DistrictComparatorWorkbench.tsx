import React, { useMemo, useState } from 'react';
import { Map as MapIcon, Search } from 'lucide-react';
import type { ActiveModule, ComputedDistrictAnalytics, RegionName } from '../../types/economic';
import { defaultSpatialIntelligenceService } from '../../gis/spatialIntelligenceService';
import {
  buildDistrictProfile,
  computeConfigurableBenchmark,
  DEFAULT_BENCHMARK_CONFIG,
  filterSelectableDistricts,
  MAX_COMPARED_DISTRICTS,
  type BenchmarkConfig,
  type NormalizationMethod,
} from '../../data/unified/districtComparator';
import { formatInr, formatInrCrore } from '../../utils/analytics';

interface DistrictComparatorWorkbenchProps {
  analytics: ComputedDistrictAnalytics[];
  comparedIds: string[];
  onChangeComparedIds: (ids: string[]) => void;
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onNavigate: (module: ActiveModule) => void;
}

export const DistrictComparatorWorkbench: React.FC<DistrictComparatorWorkbenchProps> = ({
  analytics,
  comparedIds,
  onChangeComparedIds,
  selectedDistrictId,
  onSelectDistrict,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [regionGroup, setRegionGroup] = useState<'All' | RegionName>('All');
  const [normalization, setNormalization] = useState<NormalizationMethod>('min-max');
  const [allowIllustrative, setAllowIllustrative] = useState<boolean>(true);
  const [econWeight, setEconWeight] = useState<number>(DEFAULT_BENCHMARK_CONFIG.weights.economic);

  const spatialBundle = useMemo(
    () => defaultSpatialIntelligenceService.computeSpatialBundle(analytics),
    [analytics]
  );

  const selectable = useMemo(
    () => filterSelectableDistricts(analytics, { searchQuery, region: regionGroup }),
    [analytics, searchQuery, regionGroup]
  );

  const profile = useMemo(
    () => buildDistrictProfile(selectedDistrictId, analytics, spatialBundle),
    [selectedDistrictId, analytics, spatialBundle]
  );

  const benchmark = useMemo(() => {
    const cfg: BenchmarkConfig = {
      normalization,
      allowIllustrativeAndEstimated: allowIllustrative,
      weights: {
        ...DEFAULT_BENCHMARK_CONFIG.weights,
        economic: econWeight,
      },
    };
    return computeConfigurableBenchmark(analytics, comparedIds, cfg);
  }, [analytics, comparedIds, normalization, allowIllustrative, econWeight]);

  const toggleDistrict = (id: string) => {
    if (comparedIds.includes(id)) {
      if (comparedIds.length <= 1) return;
      onChangeComparedIds(comparedIds.filter((x) => x !== id));
    } else {
      if (comparedIds.length >= MAX_COMPARED_DISTRICTS) return;
      onChangeComparedIds([...comparedIds, id]);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search, Grouping & 1-to-5 Selection */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Canonical 26-District Selector ({comparedIds.length}/{MAX_COMPARED_DISTRICTS} Selected)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Supports single-district profile, head-to-head, or up to 5 districts. Alias lookup supported (e.g. vizag, kadapa).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                aria-label="Search districts or aliases"
                placeholder="Search district or alias..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
              />
            </div>
            <select
              aria-label="Group districts by region"
              value={regionGroup}
              onChange={(e) => setRegionGroup(e.target.value as 'All' | RegionName)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
            >
              <option value="All">All Regions (26)</option>
              <option value="North Andhra">North Andhra</option>
              <option value="Coastal Andhra">Coastal Andhra</option>
              <option value="Rayalaseema">Rayalaseema</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
          {selectable.map((item) => {
            const active = comparedIds.includes(item.district.id);
            return (
              <button
                key={item.district.id}
                type="button"
                onClick={() => {
                  toggleDistrict(item.district.id);
                  onSelectDistrict(item.district.id);
                }}
                className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                  active
                    ? 'bg-blue-700 text-white border-blue-700'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.district.name} ({item.district.code})
              </button>
            );
          })}
        </div>
      </div>

      {/* District Profile + Configurable Benchmark */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {profile && (
          <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Canonical Profile · <span className="font-mono">{profile.canonicalId}</span> · {profile.region}
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-50">
                  {profile.name} ({profile.code})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('gis')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <MapIcon className="w-3.5 h-3.5" />
                Open GIS
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60">
                <p className="text-[10px] text-slate-500">GDDP / PCI (Illustrative)</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {formatInrCrore(profile.spatialContext.economicIndicators.gddpCurrentCr)} ·{' '}
                  {formatInr(profile.spatialContext.economicIndicators.perCapitaIncomeRs)}
                </p>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60">
                <p className="text-[10px] text-slate-500">Population &amp; WPR (Estimated)</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {profile.populationLakhs.toFixed(2)} L · {profile.workforceParticipationPct.toFixed(1)}% WPR
                </p>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60">
                <p className="text-[10px] text-slate-500">Spatial Cluster &amp; Quality</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  LISA {profile.spatialContext.spatialCluster.lisaCluster} ·{' '}
                  {profile.spatialContext.qualityAndProvenance.layerQualityScore.toFixed(1)}/100
                </p>
              </div>
              <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/60">
                <p className="text-[10px] text-slate-500">Completeness ({profile.datasetVersion})</p>
                <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {profile.completenessPct}% Available
                </p>
              </div>
            </div>

            <div className="text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-2 space-y-1">
              <p>
                <strong>Historical Livestock (13-District Crosswalk):</strong>{' '}
                {profile.livestockDisaggregationNote}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                <strong>Explicitly Missing:</strong> {profile.missingIndicators.join(' · ')}
              </p>
            </div>
          </div>
        )}

        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Configurable District Benchmarking Model
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {benchmark.methodologyNote}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Normalization method"
                value={normalization}
                onChange={(e) => setNormalization(e.target.value as NormalizationMethod)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="min-max">Min-Max (0–100)</option>
                <option value="z-score">Z-Score (Centered)</option>
              </select>
              <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={allowIllustrative}
                  onChange={(e) => setAllowIllustrative(e.target.checked)}
                />
                Include Illustrative/Estimated
              </label>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-slate-600 dark:text-slate-300">
              Economic Weight: {(econWeight * 100).toFixed(0)}%
            </span>
            <input
              type="range"
              aria-label="Economic weight"
              min={0.1}
              max={0.6}
              step={0.05}
              value={econWeight}
              onChange={(e) => setEconWeight(parseFloat(e.target.value))}
              className="accent-blue-700"
            />
          </div>

          {!benchmark.statisticallyDefensible ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/60 p-3 text-xs text-amber-900 dark:text-amber-200">
              {benchmark.ineligibilityReason}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-1.5 pr-2">Rank</th>
                    <th className="py-1.5 pr-2">District</th>
                    <th className="py-1.5 pr-2 text-right">Score</th>
                    <th className="py-1.5 pr-2 text-right">vs Leader</th>
                    <th className="py-1.5 text-right">Provenance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {benchmark.rows.map((r) => (
                    <tr key={r.districtId}>
                      <td className="py-1.5 pr-2 font-mono">#{r.rank}</td>
                      <td className="py-1.5 pr-2 font-medium text-slate-900 dark:text-slate-100">
                        {r.districtName}
                      </td>
                      <td className="py-1.5 pr-2 text-right font-mono">{r.compositeScore?.toFixed(1)}</td>
                      <td className="py-1.5 pr-2 text-right font-mono text-slate-500">
                        {r.deltaFromLeaderPct !== null ? `${r.deltaFromLeaderPct.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-1.5 text-right font-mono text-[10px] text-amber-700 dark:text-amber-300">
                        {r.provenance}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
