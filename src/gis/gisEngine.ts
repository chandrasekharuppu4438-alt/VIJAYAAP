import crypto from 'node:crypto';
import type { FeatureCollection } from 'geojson';
import { AP_DISTRICTS } from '../data/apDistricts';
import { buildDistrictFeatureCollection } from '../data/apGeoJson';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../utils/analytics';
import { assertSupportedCrs, epsg3857To4326, epsg4326To3857 } from './coordinateUtils';
import { validateGeoJson } from './geoJsonValidator';
import { simplifyGeometry } from './geometrySimplifier';
import type { GeoJsonValidationResult, GisDatasetProvenance } from './gisTypes';
import {
  computeCollectionBbox,
  computeFeatureBbox,
  computePolygonArea,
  createGeodesicPointBuffer,
  haversineDistance,
  isBboxWithinAndhraPradesh,
  pointInPolygonGeometry,
  spatialJoinPointsToPolygons,
} from './spatialOperations';

export function buildBaselineDistrictGeoProvenance(
  featureCollection: FeatureCollection
): GisDatasetProvenance {
  const sha256 = crypto
    .createHash('sha256')
    .update(JSON.stringify(featureCollection))
    .digest('hex');

  return {
    datasetId: 'GIS-AP-DIST-26-BASELINE',
    datasetName: 'AP 26-District Analytical Baseline Polygons (Synthetic Faceted Rings)',
    sourceAuthority: 'Internal Analytical Baseline (pending Survey of India / AP Revenue Dept)',
    sourceUrl: 'https://surveyofindia.gov.in',
    acquisitionDate: '2026-12-27',
    coordinateReferenceSystem: 'EPSG:4326',
    geographicLevel: 'district',
    featureCount: featureCollection.features.length,
    sha256,
    verificationStatus: 'ILLUSTRATIVE',
    license: 'Internal / Pending Official SoI Ingestion',
    limitations:
      'Synthetic 8-vertex rings around district centroids; not Survey of India boundaries. Mandal (679) polygons are not included.',
  };
}

export function validateBaselineDistrictGeoDataset(): {
  featureCollection: FeatureCollection;
  validation: GeoJsonValidationResult;
  provenance: GisDatasetProvenance;
} {
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const featureCollection = buildDistrictFeatureCollection(analytics);
  const validation = validateGeoJson(featureCollection, 'EPSG:4326');
  const provenance = buildBaselineDistrictGeoProvenance(featureCollection);
  return { featureCollection, validation, provenance };
}

export const GisEngine = {
  assertSupportedCrs,
  epsg4326To3857,
  epsg3857To4326,
  validateGeoJson,
  haversineDistance,
  pointInPolygonGeometry,
  computePolygonArea,
  createGeodesicPointBuffer,
  computeFeatureBbox,
  computeCollectionBbox,
  isBboxWithinAndhraPradesh,
  spatialJoinPointsToPolygons,
  simplifyGeometry,
  buildBaselineDistrictGeoProvenance,
  validateBaselineDistrictGeoDataset,
};
