import type {
  AccessibilityDiagnosticsReport,
  InfrastructureCategory,
  InfrastructureFacility,
} from './accessibilityTypes';
import { defaultGisLayerService } from './gisLayerService';
import { SpatialNetworkGraph } from './networkGraph';

const ALL_CATEGORIES: InfrastructureCategory[] = [
  'ports',
  'airports',
  'industrial-hubs',
  'sezs',
  'agricultural-markets',
  'market-yards',
  'economic-centres',
  'livestock-facilities',
];

export function runAccessibilityDiagnostics(
  facilities: InfrastructureFacility[],
  networkGraph?: SpatialNetworkGraph
): AccessibilityDiagnosticsReport {
  const facilityCountsByCategory: Record<InfrastructureCategory, number> = {
    ports: 0,
    airports: 0,
    'industrial-hubs': 0,
    sezs: 0,
    'agricultural-markets': 0,
    'market-yards': 0,
    'economic-centres': 0,
    'livestock-facilities': 0,
  };

  for (const f of facilities) {
    facilityCountsByCategory[f.category] = (facilityCountsByCategory[f.category] ?? 0) + 1;
  }

  const availableCategories = ALL_CATEGORIES.filter((c) => facilityCountsByCategory[c] > 0);
  const missingCategories = ALL_CATEGORIES.filter((c) => facilityCountsByCategory[c] === 0);

  const networkRoutingAvailable = Boolean(networkGraph && networkGraph.validation.valid);
  const travelTimeAvailable = Boolean(
    networkGraph && networkGraph.validation.valid && networkGraph.validation.hasCompleteTravelTimes
  );

  const warnings: string[] = [];
  if (!networkRoutingAvailable) {
    const roadLayer = defaultGisLayerService.getLayerById('layer-roads-osm');
    warnings.push(
      `Road/railway network graph unavailable (layer-roads-osm status: ${roadLayer?.availabilityStatus ?? 'missing'}); network accessibility cannot be calculated—falling back to straight-line Haversine proximity.`
    );
  }
  if (!travelTimeAvailable) {
    warnings.push('Validated road speeds / edge travel times are unavailable; travel-time analysis is disabled.');
  }
  if (missingCategories.length > 0) {
    warnings.push(`Missing facility datasets for categories: ${missingCategories.join(', ')}.`);
  }

  return {
    networkRoutingAvailable,
    travelTimeAvailable,
    availableCategories,
    missingCategories,
    facilityCountsByCategory,
    warnings,
  };
}
