import { AP_DISTRICTS, AP_INFRASTRUCTURE_NODES } from '../data/apDistricts';
import { AP_DISTRICT_GEO, AP_HUB_LATLNG } from '../data/apGeoJson';
import type { DistrictRecord } from '../types/economic';
import { runAccessibilityDiagnostics } from './accessibilityDiagnostics';
import type {
  AccessibilityAnalysisReport,
  AccessibilityCategoryMetric,
  DistrictAccessibilityResult,
  InfrastructureCategory,
  InfrastructureFacility,
} from './accessibilityTypes';
import { SpatialNetworkGraph } from './networkGraph';
import { haversineDistance } from './spatialOperations';

export const DEFAULT_ACCESSIBILITY_WEIGHTS: Partial<Record<InfrastructureCategory, number>> = {
  ports: 0.4,
  airports: 0.3,
  sezs: 0.2,
  'industrial-hubs': 0.1,
};

export const DEFAULT_MAX_THRESHOLD_KM = 250;

export function extractBaselineInfrastructureFacilities(): InfrastructureFacility[] {
  const facilities: InfrastructureFacility[] = [];
  for (const node of AP_INFRASTRUCTURE_NODES) {
    const latLng = AP_HUB_LATLNG[node.id];
    if (!latLng) continue;
    let category: InfrastructureCategory = 'industrial-hubs';
    if (node.type === 'Port') category = 'ports';
    else if (node.type === 'Airport') category = 'airports';
    else if (node.type === 'SEZ / Park') category = 'sezs';

    facilities.push({
      id: node.id,
      name: node.name,
      category,
      lat: latLng[0],
      lng: latLng[1],
      districtId: node.districtId,
      classification: 'ESTIMATED',
      sourceRef: 'src/data/apDistricts.ts & src/data/apGeoJson.ts (DS-008 Estimated Hub Coordinates)',
    });
  }
  return facilities;
}

export function normalizeDistanceToScore(distanceKm: number, maxThresholdKm: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || maxThresholdKm <= 0) return 0;
  return Number(Math.max(0, Math.min(100, 100 * (1 - distanceKm / maxThresholdKm))).toFixed(2));
}

export interface AccessibilityComputeOptions {
  weights?: Partial<Record<InfrastructureCategory, number>>;
  maxThresholdKm?: number;
  networkGraph?: SpatialNetworkGraph;
  originNetworkNodeIds?: Record<string, string>;
  facilityNetworkNodeIds?: Record<string, string>;
}

export function computeDistrictAccessibilityReport(
  districts: DistrictRecord[] = AP_DISTRICTS,
  facilities: InfrastructureFacility[] = extractBaselineInfrastructureFacilities(),
  options: AccessibilityComputeOptions = {}
): AccessibilityAnalysisReport {
  const maxThresholdKm = options.maxThresholdKm ?? DEFAULT_MAX_THRESHOLD_KM;
  const rawWeights = options.weights ?? DEFAULT_ACCESSIBILITY_WEIGHTS;
  const diagnostics = runAccessibilityDiagnostics(facilities, options.networkGraph);

  const useNetwork = Boolean(
    diagnostics.networkRoutingAvailable &&
      options.networkGraph &&
      options.originNetworkNodeIds &&
      options.facilityNetworkNodeIds
  );

  const distanceMethod = useNetwork ? 'network-shortest-path' : 'straight-line-haversine';
  const methodLabel = useNetwork
    ? 'Network shortest-path distance (Dijkstra)'
    : 'Geographic proximity (straight-line Haversine — not road travel distance)';

  const trackedCategories = (Object.keys(rawWeights) as InfrastructureCategory[]).filter(
    (c) => (rawWeights[c] ?? 0) > 0
  );

  const results: DistrictAccessibilityResult[] = districts.map((d) => {
    const geo = AP_DISTRICT_GEO[d.id];
    if (!geo) {
      return {
        districtId: d.id,
        districtName: d.name,
        scoreStatus: 'unavailable',
        accessibilityIndex: null,
        rank: null,
        categoryMetrics: [],
        missingCategories: diagnostics.missingCategories,
        methodLabel,
        provenanceNote: 'Missing origin coordinates for district.',
      };
    }

    const categoryMetrics: AccessibilityCategoryMetric[] = [];
    let weightedSum = 0;
    let appliedWeightSum = 0;

    for (const cat of trackedCategories) {
      const weight = rawWeights[cat] ?? 0;
      const catFacilities = facilities.filter((f) => f.category === cat);
      if (catFacilities.length === 0) {
        categoryMetrics.push({
          category: cat,
          available: false,
          nearestFacilityId: null,
          nearestFacilityName: null,
          distanceKm: null,
          distanceMethod,
          normalizedScore: null,
          weightApplied: 0,
        });
        continue;
      }

      let nearest: InfrastructureFacility | null = null;
      let minDist = Infinity;

      for (const fac of catFacilities) {
        let distKm: number | null = null;
        if (useNetwork && options.networkGraph && options.originNetworkNodeIds && options.facilityNetworkNodeIds) {
          const origNode = options.originNetworkNodeIds[d.id];
          const facNode = options.facilityNetworkNodeIds[fac.id];
          if (origNode && facNode) {
            const sp = options.networkGraph.shortestPath(origNode, facNode, 'distance');
            distKm = sp.reachable ? sp.totalDistanceKm : null;
          }
        } else {
          distKm = haversineDistance(geo.latLng[0], geo.latLng[1], fac.lat, fac.lng).kilometres;
        }
        if (distKm !== null && distKm < minDist) {
          minDist = distKm;
          nearest = fac;
        }
      }

      if (!nearest || !Number.isFinite(minDist)) {
        categoryMetrics.push({
          category: cat,
          available: false,
          nearestFacilityId: null,
          nearestFacilityName: null,
          distanceKm: null,
          distanceMethod,
          normalizedScore: null,
          weightApplied: 0,
        });
        continue;
      }

      const normScore = normalizeDistanceToScore(minDist, maxThresholdKm);
      weightedSum += normScore * weight;
      appliedWeightSum += weight;
      categoryMetrics.push({
        category: cat,
        available: true,
        nearestFacilityId: nearest.id,
        nearestFacilityName: nearest.name,
        distanceKm: Number(minDist.toFixed(2)),
        distanceMethod,
        normalizedScore: normScore,
        weightApplied: weight,
      });
    }

    const scoreAvailable = appliedWeightSum > 0;
    const accessibilityIndex = scoreAvailable
      ? Number((weightedSum / appliedWeightSum).toFixed(2))
      : null;

    return {
      districtId: d.id,
      districtName: d.name,
      scoreStatus: scoreAvailable ? 'provisional' : 'unavailable',
      accessibilityIndex,
      rank: null,
      categoryMetrics,
      missingCategories: diagnostics.missingCategories,
      methodLabel,
      provenanceNote:
        'Provisional index: uses ESTIMATED hub coordinates & missing market-yard/road/rail layers.',
    };
  });

  // Assign deterministic ranks only to districts with available scores
  const ranked = [...results]
    .filter((r) => r.accessibilityIndex !== null)
    .sort((a, b) => (b.accessibilityIndex ?? 0) - (a.accessibilityIndex ?? 0));
  ranked.forEach((r, idx) => {
    r.rank = idx + 1;
  });

  return {
    generatedAtUtc: new Date().toISOString(),
    distanceMethod,
    weightAssumptionsNote:
      'Analytical baseline weights (Ports 40%, Airports 30%, SEZs 20%, Industrial Hubs 10%) are configurable assumptions, not statutory weights.',
    appliedWeights: rawWeights,
    maxThresholdKm,
    diagnostics,
    districts: results,
  };
}
