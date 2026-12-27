import React from 'react';
import { AVAILABLE_TEMPORAL_YEARS } from '../../gis/thematicMapping';

interface GisTimeSelectorProps {
  selectedYear: string;
  onSelectYear: (year: string) => void;
  supportsHistoricalSeries: boolean;
}

export const GisTimeSelector: React.FC<GisTimeSelectorProps> = ({
  selectedYear,
  onSelectYear,
  supportsHistoricalSeries,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label
        htmlFor="gis-temporal-year"
        className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
      >
        Period:
      </label>
      <select
        id="gis-temporal-year"
        value={supportsHistoricalSeries ? selectedYear : '2024-25'}
        disabled={!supportsHistoricalSeries}
        onChange={(e) => onSelectYear(e.target.value)}
        className="px-2 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 disabled:opacity-50"
      >
        {AVAILABLE_TEMPORAL_YEARS.map((yr) => (
          <option key={yr} value={yr}>
            {yr} {yr !== '2024-25' ? '(Back-casted)' : '(Baseline)'}
          </option>
        ))}
      </select>
      {!supportsHistoricalSeries ? (
        <span className="text-[10px] text-slate-500 dark:text-slate-400">
          Single-period baseline only (no silent interpolation)
        </span>
      ) : (
        selectedYear !== '2024-25' && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
            Illustrative back-casted series
          </span>
        )
      )}
    </div>
  );
};
