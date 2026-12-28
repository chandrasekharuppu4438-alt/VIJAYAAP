import React from 'react';
import type { AccessibilityAnalysisReport } from '../../gis/accessibilityTypes';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface AccessibilityPanelProps {
  portsWeight: number;
  airportsWeight: number;
  sezsWeight: number;
  onChangePortsWeight: (w: number) => void;
  onChangeAirportsWeight: (w: number) => void;
  onChangeSezsWeight: (w: number) => void;
  loading: boolean;
  error: string | null;
  report: AccessibilityAnalysisReport | null;
  onRun: () => void;
  onSelectDistrict: (id: string) => void;
}

export const AccessibilityPanel: React.FC<AccessibilityPanelProps> = ({
  portsWeight,
  airportsWeight,
  sezsWeight,
  onChangePortsWeight,
  onChangeAirportsWeight,
  onChangeSezsWeight,
  loading,
  error,
  report,
  onRun,
  onSelectDistrict,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Infrastructure Accessibility Analysis (Provisional Proximity)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Computes straight-line Haversine proximity to estimated hubs; road-network routing &amp; travel time remain unavailable.
          </p>
        </div>
        <button
          type="button"
          onClick={onRun}
          disabled={loading}
          className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
        >
          {loading ? 'Computing Accessibility...' : 'Compute Accessibility'}
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Ports Weight ({Math.round(portsWeight * 100)}%)
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={portsWeight}
            onChange={(e) => onChangePortsWeight(Number(e.target.value))}
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Airports Weight ({Math.round(airportsWeight * 100)}%)
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={airportsWeight}
            onChange={(e) => onChangeAirportsWeight(Number(e.target.value))}
            className="w-full"
          />
        </label>
        <label className="space-y-1">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            SEZs Weight ({Math.round(sezsWeight * 100)}%)
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={sezsWeight}
            onChange={(e) => onChangeSezsWeight(Number(e.target.value))}
            className="w-full"
          />
        </label>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {!report && !loading && !error && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Adjust category weights and click <strong>Compute Accessibility</strong> to rank districts using straight-line Haversine proximity.
        </p>
      )}

      {report && (
        <div className="space-y-3">
          <GisProvenanceBadge
            classification="ESTIMATED"
            referenceYear="2025 Hubs"
            methodLabel={`${report.distanceMethod} · ${report.weightAssumptionsNote}`}
          />

          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg max-h-64">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-400 sticky top-0">
                <tr>
                  <th className="px-3 py-2">Rank</th>
                  <th className="px-3 py-2">District</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2 text-right">Provisional Index</th>
                  <th className="px-3 py-2">Nearest Port (km)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[...report.districts]
                  .sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
                  .map((d) => {
                    const port = d.categoryMetrics.find((m) => m.category === 'ports');
                    return (
                      <tr
                        key={d.districtId}
                        onClick={() => onSelectDistrict(d.districtId)}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                      >
                        <td className="px-3 py-1.5 font-mono">#{d.rank ?? '—'}</td>
                        <td className="px-3 py-1.5 font-medium text-slate-900 dark:text-slate-100">
                          {d.districtName}
                        </td>
                        <td className="px-3 py-1.5 uppercase text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                          {d.scoreStatus}
                        </td>
                        <td className="px-3 py-1.5 text-right font-mono font-semibold">
                          {d.accessibilityIndex !== null ? d.accessibilityIndex.toFixed(1) : 'N/A'}
                        </td>
                        <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">
                          {port?.nearestFacilityName
                            ? `${port.nearestFacilityName} (${port.distanceKm} km)`
                            : 'Unavailable'}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
