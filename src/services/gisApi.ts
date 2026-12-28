import { authFetch } from '../lib/authFetch';
import type { HierarchyCoverageSummary } from '../gis/administrativeTypes';
import type { GisLayerDefinition } from '../gis/gisLayers';
import type { LayerAvailabilitySummary } from '../gis/gisLayerService';
import type {
  DistrictEconomicMetricKey,
  GetisOrdGiStarResult,
  GlobalMoranResult,
  LocalMoranResult,
} from '../gis/spatialStatsTypes';
import type { AccessibilityAnalysisReport } from '../gis/accessibilityTypes';
import type { GisSourceRecord, GisSourceRegistrySummary } from '../gis/gisSourceRegistry';
import type {
  GisLayerQualityAssessment,
  GisQualityHistoryEntry,
  GisQualityOverviewReport,
} from '../gis/gisQualityTypes';

export interface GisOverviewResponse {
  success: boolean;
  hierarchy: HierarchyCoverageSummary;
  layerSummary: LayerAvailabilitySummary;
  layers: GisLayerDefinition[];
  availableAnalysisMethods: string[];
  limitations: string[];
}

export interface GisSpatialStatsRequest {
  indicator: DistrictEconomicMetricKey;
  weightingMethod: 'knn' | 'distance-band' | 'inverse-distance';
  k?: number;
  distanceThresholdKm?: number;
  alpha?: number;
  permutations?: number;
  seed?: number;
  method?: 'all' | 'global-moran' | 'lisa' | 'getis-ord-gi-star';
}

export interface GisSpatialStatsResponse {
  success: boolean;
  indicator: DistrictEconomicMetricKey;
  weightingMethod: string;
  provenance: {
    classification: string;
    referenceYear: string;
    note: string;
  };
  weightsSummary: {
    n: number;
    s0: number;
    islands: string[];
    connectedComponents: number;
    isConnected: boolean;
    distanceNote: string;
  };
  globalMoran: GlobalMoranResult | null;
  lisa: LocalMoranResult | null;
  giStar: GetisOrdGiStarResult | null;
}

export interface GisAccessibilityRequest {
  distanceMethod?: 'straight-line-haversine';
  maxThresholdKm?: number;
  weights?: {
    ports?: number;
    airports?: number;
    sezs?: number;
    'industrial-hubs'?: number;
  };
}

async function parseJsonOrThrow<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `GIS API request failed (HTTP ${res.status})`);
  }
  return data;
}

export async function fetchGisOverview(signal?: AbortSignal): Promise<GisOverviewResponse> {
  const res = await fetch('/api/v1/gis/overview', { signal });
  return parseJsonOrThrow<GisOverviewResponse>(res);
}

export async function runGisSpatialStatistics(
  body: GisSpatialStatsRequest,
  signal?: AbortSignal
): Promise<GisSpatialStatsResponse> {
  const res = await authFetch('/api/v1/gis/spatial-statistics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  return parseJsonOrThrow<GisSpatialStatsResponse>(res);
}

export async function runGisAccessibilityAnalysis(
  body: GisAccessibilityRequest,
  signal?: AbortSignal
): Promise<{ success: boolean; report: AccessibilityAnalysisReport }> {
  const res = await authFetch('/api/v1/gis/accessibility', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  return parseJsonOrThrow<{ success: boolean; report: AccessibilityAnalysisReport }>(res);
}

export interface GisSourcesResponse {
  success: boolean;
  summary: GisSourceRegistrySummary;
  sources: GisSourceRecord[];
}

export async function fetchGisSources(signal?: AbortSignal): Promise<GisSourcesResponse> {
  const res = await fetch('/api/v1/gis/sources', { signal });
  return parseJsonOrThrow<GisSourcesResponse>(res);
}

export async function fetchGisQualityOverview(
  signal?: AbortSignal
): Promise<{ success: boolean; overview: GisQualityOverviewReport }> {
  const res = await fetch('/api/v1/gis/quality/overview', { signal });
  return parseJsonOrThrow<{ success: boolean; overview: GisQualityOverviewReport }>(res);
}

export async function fetchGisLayerQuality(
  layerId: string,
  signal?: AbortSignal
): Promise<{ success: boolean; assessment: GisLayerQualityAssessment }> {
  const res = await fetch(`/api/v1/gis/quality/layers/${encodeURIComponent(layerId)}`, { signal });
  return parseJsonOrThrow<{ success: boolean; assessment: GisLayerQualityAssessment }>(res);
}

export async function fetchGisQualityHistory(
  signal?: AbortSignal
): Promise<{ success: boolean; history: GisQualityHistoryEntry[] }> {
  const res = await fetch('/api/v1/gis/quality/history', { signal });
  return parseJsonOrThrow<{ success: boolean; history: GisQualityHistoryEntry[] }>(res);
}
