import { assertSupportedCrs, isValidLngLat } from './coordinateUtils';
import type {
  GeoJsonValidationIssue,
  GeoJsonValidationResult,
  SupportedCrs,
} from './gisTypes';

const VALID_GEOMETRY_TYPES = new Set([
  'Point',
  'MultiPoint',
  'LineString',
  'MultiLineString',
  'Polygon',
  'MultiPolygon',
  'GeometryCollection',
]);

type Pos = [number, number];

function pointsEqual(a: Pos, b: Pos): boolean {
  return a[0] === b[0] && a[1] === b[1];
}

function orientation(p: Pos, q: Pos, r: Pos): number {
  const val = (q[1] - p[1]) * (r[0] - q[0]) - (q[0] - p[0]) * (r[1] - q[1]);
  if (Math.abs(val) < 1e-12) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(p: Pos, q: Pos, r: Pos): boolean {
  return (
    q[0] <= Math.max(p[0], r[0]) + 1e-12 &&
    q[0] >= Math.min(p[0], r[0]) - 1e-12 &&
    q[1] <= Math.max(p[1], r[1]) + 1e-12 &&
    q[1] >= Math.min(p[1], r[1]) - 1e-12
  );
}

function segmentsProperlyIntersect(p1: Pos, q1: Pos, p2: Pos, q2: Pos): boolean {
  const o1 = orientation(p1, q1, p2);
  const o2 = orientation(p1, q1, q2);
  const o3 = orientation(p2, q2, p1);
  const o4 = orientation(p2, q2, q1);

  if (o1 !== o2 && o3 !== o4) return true;
  if (o1 === 0 && onSegment(p1, p2, q1)) return true;
  if (o2 === 0 && onSegment(p1, q2, q1)) return true;
  if (o3 === 0 && onSegment(p2, p1, q2)) return true;
  if (o4 === 0 && onSegment(p2, q1, q2)) return true;
  return false;
}

export function hasRingSelfIntersection(ring: Pos[]): boolean {
  const segCount = ring.length - 1;
  if (segCount < 3) return false;
  for (let i = 0; i < segCount; i++) {
    const a1 = ring[i];
    const a2 = ring[i + 1];
    for (let j = i + 1; j < segCount; j++) {
      // Skip adjacent segments (including first & last sharing the closure vertex)
      if (Math.abs(i - j) <= 1 || (i === 0 && j === segCount - 1)) {
        continue;
      }
      const b1 = ring[j];
      const b2 = ring[j + 1];
      if (segmentsProperlyIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

function validateCoordinate(
  coord: unknown,
  path: string,
  errors: GeoJsonValidationIssue[]
): Pos | null {
  if (!Array.isArray(coord) || coord.length < 2) {
    errors.push({
      code: 'INVALID_COORDINATE_DIMENSION',
      path,
      message: 'Coordinate must be an array of at least [longitude, latitude].',
    });
    return null;
  }
  const lng = coord[0];
  const lat = coord[1];
  if (typeof lng !== 'number' || typeof lat !== 'number' || !Number.isFinite(lng) || !Number.isFinite(lat)) {
    errors.push({
      code: 'NON_FINITE_COORDINATE',
      path,
      message: 'Coordinate values must be finite numbers.',
    });
    return null;
  }
  if (!isValidLngLat(lng, lat)) {
    errors.push({
      code: 'COORDINATE_OUT_OF_RANGE',
      path,
      message: `EPSG:4326 coordinate [${lng}, ${lat}] out of range (lng [-180,180], lat [-90,90]).`,
    });
    return null;
  }
  return [lng, lat];
}

function validateRing(
  ringRaw: unknown,
  path: string,
  errors: GeoJsonValidationIssue[]
): void {
  if (!Array.isArray(ringRaw)) {
    errors.push({ code: 'INVALID_RING', path, message: 'Polygon ring must be an array of coordinates.' });
    return;
  }
  if (ringRaw.length < 4) {
    errors.push({
      code: 'RING_TOO_FEW_VERTICES',
      path,
      message: `Polygon ring must have at least 4 coordinates (found ${ringRaw.length}).`,
    });
    return;
  }

  const parsed: Pos[] = [];
  for (let i = 0; i < ringRaw.length; i++) {
    const pos = validateCoordinate(ringRaw[i], `${path}[${i}]`, errors);
    if (pos) parsed.push(pos);
  }
  if (parsed.length !== ringRaw.length) return;

  if (!pointsEqual(parsed[0], parsed[parsed.length - 1])) {
    errors.push({
      code: 'OPEN_POLYGON_RING',
      path,
      message: 'Polygon ring must be closed (first and last coordinate must be identical).',
    });
    return;
  }

  if (hasRingSelfIntersection(parsed)) {
    errors.push({
      code: 'SELF_INTERSECTING_POLYGON',
      path,
      message: 'Polygon ring contains self-intersecting edges.',
    });
  }
}

function validatePolygonCoords(
  ringsRaw: unknown,
  path: string,
  errors: GeoJsonValidationIssue[]
): void {
  if (!Array.isArray(ringsRaw) || ringsRaw.length === 0) {
    errors.push({
      code: 'EMPTY_POLYGON',
      path,
      message: 'Polygon coordinates must contain at least one exterior ring.',
    });
    return;
  }
  for (let r = 0; r < ringsRaw.length; r++) {
    validateRing(ringsRaw[r], `${path}[${r}]`, errors);
  }
}

function validateGeometry(
  geom: unknown,
  path: string,
  errors: GeoJsonValidationIssue[]
): number {
  if (!geom || typeof geom !== 'object') {
    errors.push({ code: 'INVALID_GEOMETRY', path, message: 'Geometry must be a non-null object.' });
    return 0;
  }
  const g = geom as Record<string, unknown>;
  if (typeof g.type !== 'string' || !VALID_GEOMETRY_TYPES.has(g.type)) {
    errors.push({
      code: 'UNSUPPORTED_GEOMETRY_TYPE',
      path,
      message: `Invalid or unsupported geometry type: "${String(g.type)}".`,
    });
    return 0;
  }

  if (g.type === 'GeometryCollection') {
    if (!Array.isArray(g.geometries)) {
      errors.push({
        code: 'INVALID_GEOMETRY_COLLECTION',
        path,
        message: 'GeometryCollection must have a geometries array.',
      });
      return 1;
    }
    let count = 0;
    for (let i = 0; i < g.geometries.length; i++) {
      count += validateGeometry(g.geometries[i], `${path}.geometries[${i}]`, errors);
    }
    return count;
  }

  const coords = g.coordinates;
  switch (g.type) {
    case 'Point':
      validateCoordinate(coords, `${path}.coordinates`, errors);
      return 1;
    case 'MultiPoint':
      if (!Array.isArray(coords) || coords.length === 0) {
        errors.push({ code: 'EMPTY_MULTIPOINT', path, message: 'MultiPoint coordinates must be non-empty.' });
      } else {
        coords.forEach((c, idx) => validateCoordinate(c, `${path}.coordinates[${idx}]`, errors));
      }
      return 1;
    case 'LineString':
      if (!Array.isArray(coords) || coords.length < 2) {
        errors.push({ code: 'INVALID_LINESTRING', path, message: 'LineString must have at least 2 positions.' });
      } else {
        coords.forEach((c, idx) => validateCoordinate(c, `${path}.coordinates[${idx}]`, errors));
      }
      return 1;
    case 'MultiLineString':
      if (!Array.isArray(coords) || coords.length === 0) {
        errors.push({ code: 'EMPTY_MULTILINESTRING', path, message: 'MultiLineString must be non-empty.' });
      } else {
        coords.forEach((line, lIdx) => {
          if (!Array.isArray(line) || line.length < 2) {
            errors.push({ code: 'INVALID_LINESTRING', path: `${path}.coordinates[${lIdx}]`, message: 'Line must have >=2 positions.' });
          } else {
            line.forEach((c, idx) => validateCoordinate(c, `${path}.coordinates[${lIdx}][${idx}]`, errors));
          }
        });
      }
      return 1;
    case 'Polygon':
      validatePolygonCoords(coords, `${path}.coordinates`, errors);
      return 1;
    case 'MultiPolygon':
      if (!Array.isArray(coords) || coords.length === 0) {
        errors.push({ code: 'EMPTY_MULTIPOLYGON', path, message: 'MultiPolygon must contain at least one Polygon.' });
      } else {
        coords.forEach((poly, pIdx) => validatePolygonCoords(poly, `${path}.coordinates[${pIdx}]`, errors));
      }
      return 1;
    default:
      return 0;
  }
}

export function validateGeoJson(
  input: unknown,
  declaredCrs: SupportedCrs | string = 'EPSG:4326'
): GeoJsonValidationResult {
  const errors: GeoJsonValidationIssue[] = [];
  const warnings: GeoJsonValidationIssue[] = [];
  let resolvedCrs: string = declaredCrs;
  try {
    resolvedCrs = assertSupportedCrs(declaredCrs);
  } catch (err: unknown) {
    errors.push({
      code: 'UNSUPPORTED_CRS',
      path: 'crs',
      message: err instanceof Error ? err.message : 'Unsupported CRS.',
    });
  }

  let featureCount = 0;
  let geometryCount = 0;
  let invalidFeatureCount = 0;

  if (!input || typeof input !== 'object') {
    errors.push({ code: 'INVALID_ROOT', path: '$', message: 'GeoJSON root must be an object.' });
    return {
      valid: false,
      errors,
      warnings,
      featureCount: 0,
      geometryCount: 0,
      invalidFeatureCount: 0,
      crs: resolvedCrs,
      validatedAtUtc: new Date().toISOString(),
    };
  }

  const root = input as Record<string, unknown>;
  const seenIds = new Set<string>();

  const validateSingleFeature = (feat: unknown, path: string): void => {
    featureCount += 1;
    const beforeErrs = errors.length;
    if (!feat || typeof feat !== 'object') {
      errors.push({ code: 'INVALID_FEATURE', path, message: 'Feature must be an object.' });
      invalidFeatureCount += 1;
      return;
    }
    const f = feat as Record<string, unknown>;
    if (f.type !== 'Feature') {
      errors.push({ code: 'INVALID_FEATURE_TYPE', path, message: `Expected type "Feature", got "${String(f.type)}".` });
    }
    if (f.id !== undefined && f.id !== null) {
      const idStr = String(f.id);
      if (seenIds.has(idStr)) {
        errors.push({ code: 'DUPLICATE_FEATURE_ID', path: `${path}.id`, message: `Duplicate feature id "${idStr}".` });
      }
      seenIds.add(idStr);
    }
    if (!f.properties || typeof f.properties !== 'object') {
      warnings.push({ code: 'MISSING_PROPERTIES', path: `${path}.properties`, message: 'Feature is missing a properties object.' });
    }
    geometryCount += validateGeometry(f.geometry, `${path}.geometry`, errors);
    if (errors.length > beforeErrs) {
      invalidFeatureCount += 1;
    }
  };

  if (root.type === 'FeatureCollection') {
    if (!Array.isArray(root.features)) {
      errors.push({ code: 'INVALID_FEATURE_COLLECTION', path: 'features', message: 'FeatureCollection must contain a features array.' });
    } else {
      root.features.forEach((f, idx) => validateSingleFeature(f, `features[${idx}]`));
    }
  } else if (root.type === 'Feature') {
    validateSingleFeature(root, '$');
  } else if (typeof root.type === 'string' && VALID_GEOMETRY_TYPES.has(root.type)) {
    geometryCount += validateGeometry(root, '$', errors);
  } else {
    errors.push({
      code: 'INVALID_GEOJSON_TYPE',
      path: 'type',
      message: `Unsupported GeoJSON root type: "${String(root.type)}".`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    featureCount,
    geometryCount,
    invalidFeatureCount,
    crs: resolvedCrs,
    validatedAtUtc: new Date().toISOString(),
  };
}
