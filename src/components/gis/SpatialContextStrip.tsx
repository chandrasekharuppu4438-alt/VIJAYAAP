import React from 'react';
import { Compass } from 'lucide-react';
import type { DistrictSpatialContext } from '../../gis/spatialContextTypes';
import { GisProvenanceBadge } from './GisProvenanceBadge';

interface SpatialContextStripProps {
  context: DistrictSpatialContext;
  workspaceFocus?: 'executive' | 'compare' | 'investment' | 'risk' | 'digital-twin';
}

export const SpatialContextStrip: React.FC<SpatialContextStripProps> = React.memo(({
  context,
  workspaceFocus = 'executive',
}) => {
  const focusNote =
    workspaceFocus === 'investment'
      ? context.investmentContext.causationDisclaimer
      : workspaceFocus === 'risk'
        ? context.riskContext.distinctionNote
        : workspaceFocus === 'digital-twin'
          ? context.digitalTwinContext.simulationDisclaimer
          : context.spatialCluster.exploratoryNote;

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <Compass className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span className="font-semibold text-slate-800 dark:text-slate-100">
          GIS Context ({context.districtName}):
        </span>
        <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
          LISA {context.spatialCluster.lisaCluster} · Gi* {context.spatialCluster.giStarHotspot} ·
          Proximity {context.accessibility.accessibilityIndex !== null
            ? `${context.accessibility.accessibilityIndex.toFixed(1)}/100`
            : 'N/A'}{' '}
          ({context.accessibility.nearestHubName ?? 'Hub'}{' '}
          {context.accessibility.nearestHubDistanceKm !== null
            ? `${context.accessibility.nearestHubDistanceKm.toFixed(1)} km`
            : '—'})
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <GisProvenanceBadge
          classification={context.qualityAndProvenance.classification}
          methodLabel={`GIS Quality ${context.qualityAndProvenance.layerQualityScore.toFixed(1)}/100`}
        />
        <span className="text-[10px] text-slate-500 dark:text-slate-400">{focusNote}</span>
      </div>
    </div>
  );
});
