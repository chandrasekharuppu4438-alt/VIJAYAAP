import type { FeatureCollection, Geometry } from 'geojson';
import { validateGeoJson } from './geoJsonValidator';
import type { BoundingBox2D, SupportedCrs } from './gisTypes';
import type { GeometryQualityReport, QualityIssue } from './gisQualityTypes';
import { computeFeatureBbox } from './spatialOperations';

function countDuplicateConsecutiveVertices(geom: Geometry | null | undefined): number {
  if (!geom) return 0;
  let dupes = 0;

  const checkRing = (coords: number[][]) => {
    for (let i = 1; i < coords.length; i++) {
      const prev = coords[i - 1];
      const curr = coords[i];
      // Do not count the closing vertex if ring has > 2 points and first === last
      if (i === coords.length - 1 && coords.length > 2) continue;
      if (prev[0] === curr[0] && prev[1] === curr[1]) {
        dupes += 1;
      }
    }
  };

  if (geom.type === 'LineString') {
    checkRing(geom.coordinates as number[][]);
  } else if (geom.type === 'MultiLineString' || geom.type === 'Polygon') {
    for (const part of geom.coordinates as number[][][]) {
      checkRing(part);
    }
  } else if (geom.type === 'MultiPolygon') {
    for (const poly of geom.coordinates as number[][][][]) {
      for (const ring of poly) {
        checkRing(ring);
      }
    }
  } else if (geom.type === 'GeometryCollection') {
    for (const sub of geom.geometries) {
      dupes += countDuplicateConsecutiveVertices(sub);
    }
  }
  return dupes;
}

function isEmptyGeometry(geom: Geometry | null | undefined): boolean {
  if (!geom) return true;
  if (geom.type === 'Point') return geom.coordinates.length < 2;
  if (geom.type === 'MultiPoint' || geom.type === 'LineString') return geom.coordinates.length === 0;
  if (geom.type === 'MultiLineString' || geom.type === 'Polygon') return geom.coordinates.length === 0;
  if (geom.type === 'MultiPolygon') return geom.coordinates.length === 0;
  if (geom.type === 'GeometryCollection') return geom.geometries.length === 0;
  return false;
}

function bboxesOverlap(a: BoundingBox2D, b: BoundingBox2D): boolean {
  return a.minLng < b.maxLng && a.maxLng > b.minLng && a.minLat < b.maxLat && a.maxLat > b.minLat;
}

export function evaluateGeometryQuality(
  featureCollection: FeatureCollection | null,
  crs: SupportedCrs = 'EPSG:4326',
  options: {
    authoritativeBoundaryVerified?: boolean;
    checkPolygonBboxOverlaps?: boolean;
  } = {}
): GeometryQualityReport {
  if (!featureCollection) {
    return {
      geometryAvailable: false,
      structurallyValid: false,
      authoritativeBoundaryVerified: false,
      featureCount: 0,
      invalidFeatureCount: 0,
      emptyGeometryCount: 0,
      duplicateVertexFeatureCount: 0,
      geometryTypeConsistent: true,
      bboxOverlapPairsCount: 0,
      validation: null,
      issues: [
        {
          code: 'GEOMETRY_MISSING',
          severity: 'error',
          category: 'geometry',
          message: 'No vector geometry dataset is available for this layer.',
        },
      ],
    };
  }

  const validation = validateGeoJson(featureCollection, crs);
  const issues: QualityIssue[] = [];

  for (const err of validation.errors) {
    issues.push({
      code: err.code,
      severity: 'error',
      category: 'geometry',
      message: `${err.path}: ${err.message}`,
    });
  }
  for (const warn of validation.warnings) {
    issues.push({
      code: warn.code,
      severity: 'warning',
      category: 'geometry',
      message: `${warn.path}: ${warn.message}`,
    });
  }

  let emptyGeometryCount = 0;
  let duplicateVertexFeatureCount = 0;
  const geomTypes = new Set<string>();
  const polyBboxes: BoundingBox2D[] = [];

  for (const feat of featureCollection.features) {
    if (isEmptyGeometry(feat.geometry)) {
      emptyGeometryCount += 1;
    } else if (feat.geometry) {
      geomTypes.add(feat.geometry.type);
      if (countDuplicateConsecutiveVertices(feat.geometry) > 0) {
        duplicateVertexFeatureCount += 1;
      }
      if (
        options.checkPolygonBboxOverlaps &&
        (feat.geometry.type === 'Polygon' || feat.geometry.type === 'MultiPolygon')
      ) {
        const bbox = computeFeatureBbox(feat);
        if (bbox) polyBboxes.push(bbox);
      }
    }
  }

  if (emptyGeometryCount > 0) {
    issues.push({
      code: 'EMPTY_GEOMETRY',
      severity: 'error',
      category: 'geometry',
      message: `${emptyGeometryCount} feature(s) contain empty or null geometry.`,
      affectedCount: emptyGeometryCount,
    });
  }

  if (duplicateVertexFeatureCount > 0) {
    issues.push({
      code: 'DUPLICATE_VERTICES',
      severity: 'warning',
      category: 'geometry',
      message: `${duplicateVertexFeatureCount} feature(s) contain duplicate consecutive vertices.`,
      affectedCount: duplicateVertexFeatureCount,
    });
  }

  const geometryTypeConsistent = geomTypes.size <= 1;
  if (!geometryTypeConsistent) {
    issues.push({
      code: 'MIXED_GEOMETRY_TYPES',
      severity: 'warning',
      category: 'geometry',
      message: `Mixed geometry types detected: ${Array.from(geomTypes).join(', ')}.`,
    });
  }

  let bboxOverlapPairsCount = 0;
  if (options.checkPolygonBboxOverlaps && polyBboxes.length > 1) {
    for (let i = 0; i < polyBboxes.length; i++) {
      for (let j = i + 1; j < polyBboxes.length; j++) {
        if (bboxesOverlap(polyBboxes[i], polyBboxes[j])) {
          bboxOverlapPairsCount += 1;
        }
      }
    }
    if (bboxOverlapPairsCount > 0) {
      issues.push({
        code: 'POLYGON_BBOX_OVERLAPS',
        severity: 'info',
        category: 'geometry',
        message: `${bboxOverlapPairsCount} polygon bounding-box pair(s) overlap (expected for adjacent/illustrative rings; verify topology on official boundaries).`,
        affectedCount: bboxOverlapPairsCount,
      });
    }
  }

  const structurallyValid = validation.valid && emptyGeometryCount === 0;
  const authoritativeBoundaryVerified =
    structurallyValid && options.authoritativeBoundaryVerified === true;

  if (structurallyValid && !authoritativeBoundaryVerified) {
    issues.push({
      code: 'STRUCTURAL_ONLY_NOT_AUTHORITATIVE',
      severity: 'warning',
      category: 'geometry',
      message:
        'Geometry passed structural RFC 7946 validation, but is NOT an officially verified authoritative boundary.',
    });
  }

  return {
    geometryAvailable: true,
    structurallyValid,
    authoritativeBoundaryVerified,
    featureCount: featureCollection.features.length,
    invalidFeatureCount: validation.invalidFeatureCount,
    emptyGeometryCount,
    duplicateVertexFeatureCount,
    geometryTypeConsistent,
    bboxOverlapPairsCount,
    validation,
    issues,
  };
}
