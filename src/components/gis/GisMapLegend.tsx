import React from 'react';
import type { LegendStop } from '../../gis/thematicMapping';

interface GisMapLegendProps {
  title: string;
  unit: string;
  classificationMethod: string;
  stops: LegendStop[];
  missingDataExplanation: string;
}

export const GisMapLegend: React.FC<GisMapLegendProps> = ({
  title,
  unit,
  classificationMethod,
  stops,
  missingDataExplanation,
}) => {
  return (
    <div
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70 p-3 space-y-2"
      aria-label="Map Legend"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
          Legend: {title}
        </span>
        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
          {unit} · {classificationMethod}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {stops.map((stop) => (
          <div key={stop.label} className="inline-flex items-center gap-1.5 text-[11px]">
            <span
              className="w-3 h-3 rounded-xs border border-slate-300 dark:border-slate-700 shrink-0"
              style={{ backgroundColor: stop.color }}
              aria-hidden="true"
            />
            <span className="text-slate-700 dark:text-slate-300">{stop.label}</span>
          </div>
        ))}
        <div className="inline-flex items-center gap-1.5 text-[11px]">
          <span
            className="w-3 h-3 rounded-xs border border-slate-300 dark:border-slate-700 shrink-0"
            style={{ backgroundColor: '#cbd5e1' }}
            aria-hidden="true"
          />
          <span className="text-slate-500 dark:text-slate-400">Unavailable / N/A</span>
        </div>
      </div>

      <p className="text-[11px] text-slate-500 dark:text-slate-400">{missingDataExplanation}</p>
    </div>
  );
};
