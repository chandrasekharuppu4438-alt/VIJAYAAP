import React from 'react';
import {
  THEMATIC_INDICATORS,
  type ThematicIndicatorId,
  type ThematicMapMode,
} from '../../gis/thematicMapping';

interface GisMetricSelectorProps {
  selectedIndicator: ThematicIndicatorId;
  onSelectIndicator: (id: ThematicIndicatorId) => void;
  thematicMode: ThematicMapMode;
  onSelectMode: (mode: ThematicMapMode) => void;
}

export const GisMetricSelector: React.FC<GisMetricSelectorProps> = ({
  selectedIndicator,
  onSelectIndicator,
  thematicMode,
  onSelectMode,
}) => {
  const indicators = Object.values(THEMATIC_INDICATORS);
  const current = THEMATIC_INDICATORS[selectedIndicator];

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-1.5">
        <label
          htmlFor="gis-thematic-indicator"
          className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
        >
          Indicator:
        </label>
        <select
          id="gis-thematic-indicator"
          value={selectedIndicator}
          onChange={(e) => onSelectIndicator(e.target.value as ThematicIndicatorId)}
          className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
        >
          {indicators.map((ind) => (
            <option key={ind.id} value={ind.id}>
              {ind.label} {!ind.availableAt26DistrictLevel ? '(Unavailable)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-1.5">
        <label
          htmlFor="gis-thematic-mode"
          className="text-[11px] font-medium text-slate-600 dark:text-slate-300"
        >
          Layer:
        </label>
        <select
          id="gis-thematic-mode"
          value={thematicMode}
          onChange={(e) => onSelectMode(e.target.value as ThematicMapMode)}
          className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
        >
          <option value="choropleth">Choropleth</option>
          <option value="graduated-symbols">Graduated Symbols</option>
          <option value="lisa-clusters">LISA Clusters</option>
          <option value="getis-ord-hotspots">Getis-Ord Gi* Hotspots</option>
          <option value="accessibility">Accessibility</option>
          <option value="data-quality">Data Quality</option>
        </select>
      </div>

      {!current.availableAt26DistrictLevel && (
        <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
          26-District Data Unavailable
        </span>
      )}
    </div>
  );
};
