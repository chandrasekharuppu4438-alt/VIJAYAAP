import type {
  InfrastructureFacility,
  ServiceAreaSummary,
} from './accessibilityTypes';
import { SpatialNetworkGraph } from './networkGraph';
import { haversineDistance } from './spatialOperations';

export interface LocationOrigin {
  id: string;
  lat: number;
  lng: number;
  networkNodeId?: string;
}

export function computeHaversineServiceArea(
  origins: LocationOrigin[],
  facilities: InfrastructureFacility[],
  thresholdKm: number
): ServiceAreaSummary {
  if (!Number.isFinite(thresholdKm) || thresholdKm <= 0) {
    throw new Error('thresholdKm must be a positive finite number.');
  }
  const facilityCountsByLocation: Record<string, number> = {};
  const coveredLocationIds: string[] = [];

  for (const orig of origins) {
    let count = 0;
    for (const fac of facilities) {
      const d = haversineDistance(orig.lat, orig.lng, fac.lat, fac.lng).kilometres;
      if (d <= thresholdKm) count++;
    }
    facilityCountsByLocation[orig.id] = count;
    if (count > 0) coveredLocationIds.push(orig.id);
  }

  const totalLocations = origins.length;
  const coveredLocations = coveredLocationIds.length;
  const coveragePct =
    totalLocations > 0 ? Number(((coveredLocations / totalLocations) * 100).toFixed(2)) : 0;

  return {
    thresholdKm,
    method: 'straight-line-haversine',
    totalLocations,
    coveredLocations,
    coveragePct,
    coveredLocationIds,
    facilityCountsByLocation,
    note: 'Numerical coverage using straight-line Haversine proximity (no synthetic service-area polygons generated).',
  };
}

export function computeNetworkServiceArea(
  origins: Array<LocationOrigin & { networkNodeId: string }>,
  facilityNodeIds: string[],
  graph: SpatialNetworkGraph,
  thresholdKm: number
): ServiceAreaSummary {
  if (!Number.isFinite(thresholdKm) || thresholdKm <= 0) {
    throw new Error('thresholdKm must be a positive finite number.');
  }
  const facilityCountsByLocation: Record<string, number> = {};
  const coveredLocationIds: string[] = [];

  for (const orig of origins) {
    let count = 0;
    for (const facNodeId of facilityNodeIds) {
      const sp = graph.shortestPath(orig.networkNodeId, facNodeId, 'distance');
      if (sp.reachable && sp.totalDistanceKm !== null && sp.totalDistanceKm <= thresholdKm) {
        count++;
      }
    }
    facilityCountsByLocation[orig.id] = count;
    if (count > 0) coveredLocationIds.push(orig.id);
  }

  const totalLocations = origins.length;
  const coveredLocations = coveredLocationIds.length;
  const coveragePct =
    totalLocations > 0 ? Number(((coveredLocations / totalLocations) * 100).toFixed(2)) : 0;

  return {
    thresholdKm,
    method: 'network-shortest-path',
    totalLocations,
    coveredLocations,
    coveragePct,
    coveredLocationIds,
    facilityCountsByLocation,
    note: 'Numerical coverage along validated network shortest paths (Dijkstra).',
  };
}
