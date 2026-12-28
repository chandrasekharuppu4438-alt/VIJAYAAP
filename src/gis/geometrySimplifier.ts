import type { LineString, MultiPolygon, Polygon } from 'geojson';
import { WEB_MERCATOR_RADIUS_M } from './coordinateUtils';
import { validateGeoJson } from './geoJsonValidator';
import type { SimplificationResult } from './gisTypes';

type Pos = [number, number];

function perpendicularDistance(pt: Pos, lineStart: Pos, lineEnd: Pos): number {
  const [x, y] = pt;
  const [x1, y1] = lineStart;
  const [x2, y2] = lineEnd;
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) {
    return Math.hypot(x - x1, y - y1);
  }
  const num = Math.abs(dy * x - dx * y + x2 * y1 - y2 * x1);
  const den = Math.hypot(dx, dy);
  return num / den;
}

function douglasPeuckerOpen(points: Pos[], toleranceDeg: number): Pos[] {
  if (points.length <= 2) return points.map((p) => [p[0], p[1]]);
  let maxDist = 0;
  let index = 0;
  const end = points.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpendicularDistance(points[i], points[0], points[end]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > toleranceDeg) {
    const left = douglasPeuckerOpen(points.slice(0, index + 1), toleranceDeg);
    const right = douglasPeuckerOpen(points.slice(index), toleranceDeg);
    return [...left.slice(0, -1), ...right];
  }
  return [[points[0][0], points[0][1]], [points[end][0], points[end][1]]];
}

function simplifyRing(ring: Pos[], toleranceDeg: number): Pos[] {
  if (ring.length <= 4) return ring.map((p) => [p[0], p[1]]);
  const open = ring.slice(0, -1);
  const mid = Math.floor(open.length / 2);
  const firstHalf = douglasPeuckerOpen(open.slice(0, mid + 1), toleranceDeg);
  const secondHalf = douglasPeuckerOpen([...open.slice(mid), open[0]], toleranceDeg);
  const combined = [...firstHalf.slice(0, -1), ...secondHalf];
  if (combined.length < 4) {
    return ring.map((p) => [p[0], p[1]]);
  }
  combined[combined.length - 1] = [combined[0][0], combined[0][1]];
  return combined;
}

function countVertices(geom: Polygon | MultiPolygon | LineString): number {
  if (geom.type === 'LineString') return geom.coordinates.length;
  if (geom.type === 'Polygon') return geom.coordinates.reduce((s, r) => s + r.length, 0);
  return geom.coordinates.reduce(
    (s, poly) => s + poly.reduce((rs, r) => rs + r.length, 0),
    0
  );
}

export function simplifyGeometry<T extends Polygon | MultiPolygon | LineString>(
  geometry: T,
  tolerance: number,
  toleranceUnit: 'degrees' | 'metres' = 'degrees'
): SimplificationResult<T> {
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    return {
      accepted: false,
      simplified: null,
      originalVertexCount: countVertices(geometry),
      simplifiedVertexCount: 0,
      reductionPct: 0,
      tolerance,
      toleranceUnit,
      rejectionReason: 'Tolerance must be a non-negative finite number.',
    };
  }

  // Convert metres to approximate degrees at equator/AP (~111.32 km/deg)
  const toleranceDeg =
    toleranceUnit === 'metres'
      ? (tolerance / WEB_MERCATOR_RADIUS_M) * (180 / Math.PI)
      : tolerance;

  const originalVertexCount = countVertices(geometry);
  let candidate: T;

  if (geometry.type === 'LineString') {
    const simplifiedLine = douglasPeuckerOpen(geometry.coordinates as Pos[], toleranceDeg);
    candidate = { type: 'LineString', coordinates: simplifiedLine } as unknown as T;
  } else if (geometry.type === 'Polygon') {
    const simplifiedRings = geometry.coordinates.map((ring) =>
      simplifyRing(ring as Pos[], toleranceDeg)
    );
    candidate = { type: 'Polygon', coordinates: simplifiedRings } as unknown as T;
  } else {
    const simplifiedPolys = geometry.coordinates.map((poly) =>
      poly.map((ring) => simplifyRing(ring as Pos[], toleranceDeg))
    );
    candidate = { type: 'MultiPolygon', coordinates: simplifiedPolys } as unknown as T;
  }

  const validation = validateGeoJson(candidate, 'EPSG:4326');
  if (!validation.valid) {
    return {
      accepted: false,
      simplified: null,
      originalVertexCount,
      simplifiedVertexCount: countVertices(candidate),
      reductionPct: 0,
      tolerance,
      toleranceUnit,
      rejectionReason: `Simplification produced invalid topology: ${validation.errors[0]?.message ?? 'unknown error'}`,
    };
  }

  const simplifiedVertexCount = countVertices(candidate);
  const reductionPct =
    originalVertexCount > 0
      ? Number((((originalVertexCount - simplifiedVertexCount) / originalVertexCount) * 100).toFixed(2))
      : 0;

  return {
    accepted: true,
    simplified: candidate,
    originalVertexCount,
    simplifiedVertexCount,
    reductionPct,
    tolerance,
    toleranceUnit,
  };
}
