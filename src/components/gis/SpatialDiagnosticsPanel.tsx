import React from 'react';
import type { HierarchyCoverageSummary } from '../../gis/administrativeTypes';
import type { LayerAvailabilitySummary } from '../../gis/gisLayerService';
import type { SpatialDiagnosticsReport } from '../../gis/spatialStatsTypes';
import type { AccessibilityDiagnosticsReport } from '../../gis/accessibilityTypes';

interface SpatialDiagnosticsPanelProps {
  hierarchy: HierarchyCoverageSummary;
  layerSummary: LayerAvailabilitySummary;
  spatialDiagnostics?: SpatialDiagnosticsReport | null;
  accessibilityDiagnostics?: AccessibilityDiagnosticsReport | null;
  limitations: string[];
}

export const SpatialDiagnosticsPanel: React.FC<SpatialDiagnosticsPanelProps> = ({
  hierarchy,
  layerSummary,
  spatialDiagnostics,
  accessibilityDiagnostics,
  limitations,
}) => {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Spatial Diagnostics &amp; Data-Quality Guardrails
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Monitors missing geometry, unverified boundaries, isolated spatial units, and sample-size limits.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400">Districts (Baseline)</p>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {hierarchy.availableDistricts} / {hierarchy.expectedDistricts}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400">Mandal Polygons</p>
          <p className="text-base font-bold text-rose-700 dark:text-rose-400 mt-0.5">
            {hierarchy.availableMandalRecords} / {hierarchy.expectedMandalsOfficial}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400">Missing GIS Layers</p>
          <p className="text-base font-bold text-amber-700 dark:text-amber-400 mt-0.5">
            {layerSummary.missingCount} / {layerSummary.totalRegistered}
          </p>
        </div>
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <p className="text-slate-500 dark:text-slate-400">Network Routing</p>
          <p className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {accessibilityDiagnostics?.networkRoutingAvailable ? 'Available' : 'Unavailable'}
          </p>
        </div>
      </div>

      {spatialDiagnostics && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            Spatial Statistics Diagnostics (N={spatialDiagnostics.observationCount})
          </p>
          <p className="text-slate-600 dark:text-slate-400">
            Missing values: {spatialDiagnostics.missingValueCount} · Islands:{' '}
            {spatialDiagnostics.islands.length} · Components:{' '}
            {spatialDiagnostics.connectedComponentCount} · Eligible:{' '}
            {spatialDiagnostics.eligible ? 'Yes' : 'No'}
          </p>
        </div>
      )}

      <div className="rounded-lg border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/20 p-3 space-y-1 text-xs text-amber-900 dark:text-amber-200">
        <p className="font-semibold">Active Limitations &amp; Warnings</p>
        <ul className="list-disc pl-4 space-y-0.5">
          {limitations.map((lim, i) => (
            <li key={i}>{lim}</li>
          ))}
          {accessibilityDiagnostics?.warnings.map((w, i) => (
            <li key={`acc-${i}`}>{w}</li>
          ))}
        </ul>
      </div>
    </div>
  );
};
