import React from 'react';
import type { ComputedDistrictAnalytics } from '../../types/economic';
import type { ThematicIndicatorMeta, ThematicMapMode } from '../../gis/thematicMapping';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface GisMapWorkspaceProps {
  indicator: ThematicIndicatorMeta;
  mode: ThematicMapMode;
  selectedYear: string;
  tabularView: boolean;
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  children: React.ReactNode;
}

export const GisMapWorkspace: React.FC<GisMapWorkspaceProps> = ({
  indicator,
  mode,
  selectedYear,
  tabularView,
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  children,
}) => {
  return (
    <div className="space-y-3">
      <div className="px-4 pt-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {indicator.label} · <span className="capitalize">{mode.replace(/-/g, ' ')}</span>
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Source: {indicator.source} · Unit: {indicator.unit}
          </p>
        </div>
        <GisProvenanceBadge
          classification={indicator.provenance}
          referenceYear={selectedYear}
          methodLabel={`Updated ${indicator.lastUpdatedDate}`}
        />
      </div>

      {!indicator.availableAt26DistrictLevel && (
        <div className="mx-4 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/60 p-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Indicator Unavailable at 26-District Resolution:</strong>{' '}
          {indicator.missingDataExplanation}
        </div>
      )}

      {tabularView ? (
        <div className="px-4 pb-4 overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">District</th>
                <th className="py-2 pr-3">Region</th>
                <th className="py-2 pr-3 text-right">{indicator.label} ({selectedYear})</th>
                <th className="py-2 text-right">DEI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {analytics.map((a) => {
                const val = indicator.extractor(a, selectedYear);
                const isSelected = a.district.id === selectedDistrictId;
                return (
                  <tr
                    key={a.district.id}
                    onClick={() => onSelectDistrict(a.district.id)}
                    className={`cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 ${
                      isSelected ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold' : ''
                    }`}
                  >
                    <td className="py-1.5 pr-3 text-slate-900 dark:text-slate-100">{a.district.name}</td>
                    <td className="py-1.5 pr-3 text-slate-500 dark:text-slate-400">{a.district.region}</td>
                    <td className="py-1.5 pr-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                      {val === null ? 'Unavailable' : indicator.format(val)}
                    </td>
                    <td className="py-1.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {a.deiScore.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </div>
  );
};
