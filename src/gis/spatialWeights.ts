import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { isValidLngLat } from './coordinateUtils';
import { validateGeoJson } from './geoJsonValidator';
import { haversineDistance } from './spatialOperations';
import type {
  SpatialPointInput,
  SpatialWeightsMatrix,
  SpatialWeightsOptions,
} from './spatialStatsTypes';

function validatePointInputs(points: SpatialPointInput[]): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  for (const pt of points) {
    if (!pt.id || typeof pt.id !== 'string' || pt.id.trim().length === 0) {
      throw new Error('Spatial unit id must be a non-empty string.');
    }
    if (seen.has(pt.id)) {
      throw new Error(`Duplicate spatial unit identifier: "${pt.id}".`);
    }
    if (!isValidLngLat(pt.lng, pt.lat)) {
      throw new Error(`Invalid WGS84 coordinates for unit "${pt.id}": [${pt.lng}, ${pt.lat}].`);
    }
    seen.add(pt.id);
    ids.push(pt.id);
  }
  return ids;
}

function analyzeGraphConnectivity(
  ids: string[],
  weights: number[][],
  includesSelfWeights: boolean
): { islands: string[]; connectedComponents: string[][]; isConnected: boolean } {
  const n = ids.length;
  const islands: string[] = [];
  const adj: number[][] = Array.from({ length: n }, () => []);

  for (let i = 0; i < n; i++) {
    let neighborCount = 0;
    for (let j = 0; j < n; j++) {
      if (i === j && includesSelfWeights) continue;
      if (weights[i][j] > 0 || weights[j][i] > 0) {
        adj[i].push(j);
        if (i !== j) neighborCount++;
      }
    }
    if (neighborCount === 0) {
      islands.push(ids[i]);
    }
  }

  const visited = new Array<boolean>(n).fill(false);
  const connectedComponents: string[][] = [];
  for (let start = 0; start < n; start++) {
    if (visited[start]) continue;
    const comp: string[] = [];
    const queue: number[] = [start];
    visited[start] = true;
    while (queue.length > 0) {
      const curr = queue.shift()!;
      comp.push(ids[curr]);
      for (const next of adj[curr]) {
        if (!visited[next]) {
          visited[next] = true;
          queue.push(next);
        }
      }
    }
    connectedComponents.push(comp);
  }

  return {
    islands,
    connectedComponents,
    isConnected: connectedComponents.length <= 1,
  };
}

function isMatrixSymmetric(weights: number[][]): boolean {
  const n = weights.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      if (Math.abs(weights[i][j] - weights[j][i]) > 1e-9) return false;
    }
  }
  return true;
}

function finalizeWeightsMatrix(
  ids: string[],
  rawWeights: number[][],
  options: SpatialWeightsOptions,
  distanceNote: string,
  warnings: string[]
): SpatialWeightsMatrix {
  const n = ids.length;
  const weights = rawWeights.map((row) => [...row]);
  const rowStandardize = options.rowStandardize ?? true;
  const includesSelfWeights = options.includeSelf ?? false;

  if (includesSelfWeights) {
    for (let i = 0; i < n; i++) {
      if (weights[i][i] === 0) weights[i][i] = 1;
    }
  }

  if (rowStandardize) {
    for (let i = 0; i < n; i++) {
      const rowSum = weights[i].reduce((s, v) => s + v, 0);
      if (rowSum > 0) {
        for (let j = 0; j < n; j++) {
          weights[i][j] = weights[i][j] / rowSum;
        }
      }
    }
  }

  let s0 = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      s0 += weights[i][j];
    }
  }

  const graph = analyzeGraphConnectivity(ids, weights, includesSelfWeights);
  if (graph.islands.length > 0) {
    warnings.push(`Isolated spatial units (zero neighbours): ${graph.islands.join(', ')}.`);
  }
  if (!graph.isConnected) {
    warnings.push(
      `Spatial graph is disconnected (${graph.connectedComponents.length} components).`
    );
  }

  return {
    ids,
    n,
    method: options.method,
    weights,
    rowStandardized: rowStandardize,
    symmetric: isMatrixSymmetric(weights),
    includesSelfWeights,
    s0,
    islands: graph.islands,
    connectedComponents: graph.connectedComponents,
    isConnected: graph.isConnected,
    distanceNote,
    warnings,
  };
}

export function buildDistanceSpatialWeights(
  points: SpatialPointInput[],
  options: Omit<SpatialWeightsOptions, 'method'> & {
    method: 'knn' | 'distance-band' | 'inverse-distance';
  }
): SpatialWeightsMatrix {
  const ids = validatePointInputs(points);
  const n = points.length;
  const weights: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  const warnings: string[] = [];

  if (n < 2) {
    warnings.push('Fewer than 2 spatial units provided.');
    return finalizeWeightsMatrix(
      ids,
      weights,
      options,
      'Geodesic Haversine straight-line distance (not road-network travel distance).',
      warnings
    );
  }

  // Precompute pairwise geodesic Haversine distances in km
  const distKm: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const d = haversineDistance(points[i].lat, points[i].lng, points[j].lat, points[j].lng).kilometres;
      distKm[i][j] = d;
      distKm[j][i] = d;
    }
  }

  if (options.method === 'knn') {
    const k = Math.max(1, Math.min(n - 1, Math.floor(options.k ?? 4)));
    for (let i = 0; i < n; i++) {
      const neighbors = Array.from({ length: n }, (_, j) => ({ j, d: distKm[i][j] }))
        .filter((x) => x.j !== i)
        .sort((a, b) => a.d - b.d)
        .slice(0, k);
      for (const nb of neighbors) {
        weights[i][nb.j] = 1;
      }
    }
  } else if (options.method === 'distance-band') {
    const thresholdKm = options.distanceThresholdKm ?? 150;
    if (!Number.isFinite(thresholdKm) || thresholdKm <= 0) {
      throw new Error('distanceThresholdKm must be a positive finite number.');
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (distKm[i][j] <= thresholdKm) {
          weights[i][j] = 1;
          weights[j][i] = 1;
        }
      }
    }
  } else if (options.method === 'inverse-distance') {
    const power = options.inversePower ?? 1;
    const cutoffKm = options.distanceThresholdKm ?? Infinity;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const d = distKm[i][j];
        if (d <= cutoffKm) {
          const w = 1 / Math.pow(Math.max(1, d), power);
          weights[i][j] = w;
          weights[j][i] = w;
        }
      }
    }
  }

  return finalizeWeightsMatrix(
    ids,
    weights,
    options,
    'Geodesic Haversine straight-line distance (distinct from actual road-network connectivity).',
    warnings
  );
}

/**
 * Builds Queen contiguity weights from verified polygon boundaries.
 * Explicitly rejects ILLUSTRATIVE, ESTIMATED, or MISSING geometries.
 */
export function buildContiguitySpatialWeights(
  polygons: Feature<Polygon | MultiPolygon>[],
  options: Omit<SpatialWeightsOptions, 'method'>
): SpatialWeightsMatrix {
  const prov = options.provenance;
  if (
    !prov ||
    (prov.verificationStatus !== 'OFFICIAL_VERIFIED' &&
      prov.verificationStatus !== 'OFFICIAL_PENDING_VALIDATION' &&
      prov.verificationStatus !== 'DERIVED_FROM_OFFICIAL')
  ) {
    throw new Error(
      `Authoritative contiguity weights require verified or official-derived geometry provenance (received: ${prov?.verificationStatus ?? 'NONE'}).`
    );
  }

  const fc = { type: 'FeatureCollection' as const, features: polygons };
  const geoValidation = validateGeoJson(fc, prov.coordinateReferenceSystem);
  if (!geoValidation.valid) {
    throw new Error(
      `Polygon geometry failed validation: ${geoValidation.errors[0]?.message ?? 'invalid topology'}.`
    );
  }

  const ids: string[] = [];
  const seen = new Set<string>();
  for (const poly of polygons) {
    const id = String(poly.id ?? poly.properties?.id ?? '');
    if (!id) throw new Error('Every polygon feature must have a non-empty id.');
    if (seen.has(id)) throw new Error(`Duplicate polygon identifier: "${id}".`);
    seen.add(id);
    ids.push(id);
  }

  const n = polygons.length;
  const weights: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));

  const getVertexSet = (geom: Polygon | MultiPolygon): Set<string> => {
    const set = new Set<string>();
    const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
    for (const rings of polys) {
      for (const ring of rings) {
        for (const [lng, lat] of ring) {
          set.add(`${lng.toFixed(5)},${lat.toFixed(5)}`);
        }
      }
    }
    return set;
  };

  const vertexSets = polygons.map((p) => getVertexSet(p.geometry));
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      for (const key of vertexSets[i]) {
        if (vertexSets[j].has(key)) {
          weights[i][j] = 1;
          weights[j][i] = 1;
          break;
        }
      }
    }
  }

  return finalizeWeightsMatrix(
    ids,
    weights,
    { ...options, method: 'contiguity' },
    'Shared-vertex Queen polygon contiguity from validated polygon boundaries.',
    []
  );
}
