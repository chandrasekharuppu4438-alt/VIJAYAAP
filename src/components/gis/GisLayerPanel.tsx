import React, { useMemo, useState } from 'react';
import type { GisLayerAvailability, GisLayerDefinition } from '../../gis/gisLayers';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface GisLayerPanelProps {
  layers: GisLayerDefinition[];
}

export const GisLayerPanel: React.FC<GisLayerPanelProps> = ({ layers }) => {
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | GisLayerAvailability>('all');
  const [levelFilter, setLevelFilter] = useState<string>('all');

  const filtered = useMemo(
    () =>
      layers.filter((l) => {
        if (availabilityFilter !== 'all' && l.availabilityStatus !== availabilityFilter) return false;
        if (levelFilter !== 'all' && l.administrativeLevel !== levelFilter) return false;
        return true;
      }),
    [layers, availabilityFilter, levelFilter]
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            GIS Layer Registry ({filtered.length} / {layers.length})
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Distinguishes available illustrative/estimated geometry from pending and missing official layers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by availability"
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value as 'all' | GisLayerAvailability)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Availability</option>
            <option value="available">Available</option>
            <option value="pending_validation">Pending Validation</option>
            <option value="missing">Missing</option>
          </select>
          <select
            aria-label="Filter by administrative level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Levels</option>
            <option value="state">State</option>
            <option value="district">District</option>
            <option value="mandal">Mandal</option>
            <option value="hub">Hub</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
          No GIS layers match the selected filters.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filtered.map((layer) => (
            <div
              key={layer.id}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3 space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {layer.name}
                </span>
                <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                  {layer.availabilityStatus}
                </span>
              </div>
              <GisProvenanceBadge
                classification={layer.dataClassification}
                referenceYear={layer.lastUpdatedDate}
                methodLabel={`${layer.administrativeLevel} · ${layer.geometryType}`}
              />
              <p className="text-[11px] text-slate-600 dark:text-slate-300">{layer.sourceName}</p>
              <div className="flex flex-wrap gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                <span>CRS: {layer.crs}</span>
                <span>·</span>
                <span>Val: {layer.validationStatus}</span>
                {layer.dataVersion !== undefined && (
                  <>
                    <span>·</span>
                    <span>v{layer.dataVersion}</span>
                  </>
                )}
                {layer.featureCount !== undefined && (
                  <>
                    <span>·</span>
                    <span>{layer.featureCount} features</span>
                  </>
                )}
              </div>
              {layer.coverageSummary && (
                <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Coverage: {layer.coverageSummary}
                </p>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{layer.knownLimitations}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
