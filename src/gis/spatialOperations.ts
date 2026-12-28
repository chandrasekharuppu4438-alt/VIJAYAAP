import type { Feature, FeatureCollection, Geometry, MultiPolygon, Point, Polygon } from 'geojson';
import {
  AP_SPATIAL_EXTENT,
  EARTH_RADIUS_KM,
  EARTH_RADIUS_METRES,
  isWithinAndhraPradeshExtent,
} from './coordinateUtils';
import type {
  BoundingBox2D,
  HaversineDistanceResult,
  PointContainmentStatus,
  PolygonAreaResult,
  SpatialJoinMatch,
} from './gisTypes';

type Pos = [number, number];

export function haversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): HaversineDistanceResult {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const metres = EARTH_RADIUS_METRES * c;
  const kilometres = EARTH_RADIUS_KM * c;
  return { kilometres, metres };
}

function pointOnSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): boolean {
  const lenSq = (bx - ax) ** 2 + (by - ay) ** 2;
  if (lenSq === 0) {
    return Math.hypot(px - ax, py - ay) <= 1e-9;
  }
  const cross = (py - ay) * (bx - ax) - (px - ax) * (by - ay);
  if (Math.abs(cross) / Math.sqrt(lenSq) > 1e-9) return false;
  const dot = (px - ax) * (bx - ax) + (py - ay) * (by - ay);
  if (dot < -1e-9) return false;
  return dot <= lenSq + 1e-9;
}

function pointInRing(lng: number, lat: number, ring: Pos[]): PointContainmentStatus {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (pointOnSegment(lng, lat, xj, yj, xi, yi)) {
      return 'boundary';
    }
    const intersects =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside ? 'inside' : 'outside';
}

export function pointInPolygonGeometry(
  lng: number,
  lat: number,
  geometry: Polygon | MultiPolygon
): PointContainmentStatus {
  const checkSinglePolygon = (rings: number[][][]): PointContainmentStatus => {
    if (rings.length === 0) return 'outside';
    const outer = pointInRing(lng, lat, rings[0] as Pos[]);
    if (outer === 'outside') return 'outside';
    if (outer === 'boundary') return 'boundary';

    for (let h = 1; h < rings.length; h++) {
      const holeStatus = pointInRing(lng, lat, rings[h] as Pos[]);
      if (holeStatus === 'inside') return 'outside';
      if (holeStatus === 'boundary') return 'boundary';
    }
    return 'inside';
  };

  if (geometry.type === 'Polygon') {
    return checkSinglePolygon(geometry.coordinates);
  }
  let anyBoundary = false;
  for (const polyCoords of geometry.coordinates) {
    const status = checkSinglePolygon(polyCoords);
    if (status === 'inside') return 'inside';
    if (status === 'boundary') anyBoundary = true;
  }
  return anyBoundary ? 'boundary' : 'outside';
}

/**
 * Spherical excess ring area (Chamberlain & Duquette, JPL 2007) on WGS84 mean radius.
 */
function sphericalRingAreaSqM(ring: Pos[]): number {
  if (ring.length < 4) return 0;
  const toRad = (d: number) => (d * Math.PI) / 180;
  let total = 0;
  const n = ring.length - 1;
  for (let i = 0; i < n; i++) {
    const p1 = ring[i];
    const p2 = ring[(i + 1) % n];
    const p3 = ring[(i + 2) % n];
    total += (toRad(p3[0]) - toRad(p1[0])) * Math.sin(toRad(p2[1]));
  }
  return Math.abs((total * EARTH_RADIUS_METRES * EARTH_RADIUS_METRES) / 2);
}

export function computePolygonArea(geometry: Polygon | MultiPolygon): PolygonAreaResult {
  const singleArea = (rings: number[][][]): number => {
    if (rings.length === 0) return 0;
    let area = sphericalRingAreaSqM(rings[0] as Pos[]);
    for (let h = 1; h < rings.length; h++) {
      area = Math.max(0, area - sphericalRingAreaSqM(rings[h] as Pos[]));
    }
    return area;
  };

  const squareMetres =
    geometry.type === 'Polygon'
      ? singleArea(geometry.coordinates)
      : geometry.coordinates.reduce((sum, poly) => sum + singleArea(poly), 0);

  return {
    squareMetres,
    squareKilometres: squareMetres / 1_000_000,
    method: 'spherical-excess-wgs84-mean-radius',
    assumptions:
      'Uses spherical Earth approximation (R = 6,371,008.8 m) rather than ellipsoidal Karney geodesics; accuracy within ~0.3% at Andhra Pradesh latitudes (12.5°N–19.3°N).',
  };
}

export function createGeodesicPointBuffer(
  centerLng: number,
  centerLat: number,
  radiusKm: number,
  steps = 36
): Polygon {
  if (radiusKm <= 0) {
    throw new Error('Buffer radiusKm must be positive.');
  }
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const angDist = radiusKm / EARTH_RADIUS_KM;
  const lat1 = toRad(centerLat);
  const lng1 = toRad(centerLng);
  const ring: Pos[] = [];

  for (let i = 0; i < steps; i++) {
    const bearing = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(
      Math.sin(lat1) * Math.cos(angDist) +
        Math.cos(lat1) * Math.sin(angDist) * Math.cos(bearing)
    );
    const lng2 =
      lng1 +
      Math.atan2(
        Math.sin(bearing) * Math.sin(angDist) * Math.cos(lat1),
        Math.cos(angDist) - Math.sin(lat1) * Math.sin(lat2)
      );
    ring.push([Number(toDeg(lng2).toFixed(6)), Number(toDeg(lat2).toFixed(6))]);
  }
  ring.push([...ring[0]] as Pos);
  return { type: 'Polygon', coordinates: [ring] };
}

function collectPositions(geom: Geometry, out: Pos[]): void {
  switch (geom.type) {
    case 'Point':
      out.push(geom.coordinates as Pos);
      break;
    case 'MultiPoint':
    case 'LineString':
      geom.coordinates.forEach((c) => out.push(c as Pos));
      break;
    case 'MultiLineString':
    case 'Polygon':
      geom.coordinates.forEach((ring) => ring.forEach((c) => out.push(c as Pos)));
      break;
    case 'MultiPolygon':
      geom.coordinates.forEach((poly) =>
        poly.forEach((ring) => ring.forEach((c) => out.push(c as Pos)))
      );
      break;
    case 'GeometryCollection':
      geom.geometries.forEach((g) => collectPositions(g, out));
      break;
  }
}

export function computeFeatureBbox(feature: Feature): BoundingBox2D {
  const positions: Pos[] = [];
  if (feature.geometry) collectPositions(feature.geometry, positions);
  if (positions.length === 0) {
    throw new Error('Cannot compute bounding box for empty geometry.');
  }
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const [lng, lat] of positions) {
    if (lng < minLng) minLng = lng;
    if (lat < minLat) minLat = lat;
    if (lng > maxLng) maxLng = lng;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLng, minLat, maxLng, maxLat };
}

export function computeCollectionBbox(collection: FeatureCollection): BoundingBox2D {
  if (collection.features.length === 0) {
    throw new Error('Cannot compute bounding box for empty FeatureCollection.');
  }
  let minLng = Infinity;
  let minLat = Infinity;
  let maxLng = -Infinity;
  let maxLat = -Infinity;
  for (const feat of collection.features) {
    const b = computeFeatureBbox(feat);
    if (b.minLng < minLng) minLng = b.minLng;
    if (b.minLat < minLat) minLat = b.minLat;
    if (b.maxLng > maxLng) maxLng = b.maxLng;
    if (b.maxLat > maxLat) maxLat = b.maxLat;
  }
  return { minLng, minLat, maxLng, maxLat };
}

export function isBboxWithinAndhraPradesh(bbox: BoundingBox2D): boolean {
  return (
    isWithinAndhraPradeshExtent(bbox.minLng, bbox.minLat) &&
    isWithinAndhraPradeshExtent(bbox.maxLng, bbox.maxLat) &&
    bbox.minLng >= AP_SPATIAL_EXTENT.minLng &&
    bbox.maxLng <= AP_SPATIAL_EXTENT.maxLng
  );
}

export function spatialJoinPointsToPolygons(
  points: Feature<Point>[],
  polygons: Feature<Polygon | MultiPolygon>[]
): SpatialJoinMatch[] {
  return points.map((pt, pointIndex) => {
    const [lng, lat] = pt.geometry.coordinates;
    let boundaryMatch: Feature<Polygon | MultiPolygon> | null = null;

    for (const poly of polygons) {
      const status = pointInPolygonGeometry(lng, lat, poly.geometry);
      if (status === 'inside') {
        return {
          pointIndex,
          pointId: pt.id ?? null,
          matchedFeatureId: poly.id ?? (poly.properties?.id as string | undefined) ?? null,
          matchedDistrictName: (poly.properties?.name as string | undefined) ?? null,
          containment: 'inside',
        };
      }
      if (status === 'boundary' && !boundaryMatch) {
        boundaryMatch = poly;
      }
    }

    if (boundaryMatch) {
      return {
        pointIndex,
        pointId: pt.id ?? null,
        matchedFeatureId: boundaryMatch.id ?? (boundaryMatch.properties?.id as string | undefined) ?? null,
        matchedDistrictName: (boundaryMatch.properties?.name as string | undefined) ?? null,
        containment: 'boundary',
      };
    }

    return {
      pointIndex,
      pointId: pt.id ?? null,
      matchedFeatureId: null,
      matchedDistrictName: null,
      containment: 'outside',
    };
  });
}
