import type { Feature, FeatureCollection, Geometry } from 'geojson';
import type { IndicatorClassification } from '../types/economic';

export type SupportedCrs = 'EPSG:4326' | 'EPSG:3857';

export type GisGeographicLevel =
  | 'state'
  | 'district'
  | 'mandal'
  | 'industrial-corridor'
  | 'infrastructure-hub'
  | 'market-location';

export interface GisDatasetProvenance {
  datasetId: string;
  datasetName: string;
  sourceAuthority: string;
  sourceUrl: string;
  acquisitionDate: string;
  coordinateReferenceSystem: SupportedCrs;
  geographicLevel: GisGeographicLevel;
  featureCount: number;
  sha256: string;
  verificationStatus: IndicatorClassification;
  license: string;
  limitations: string;
}

export interface GeoJsonValidationIssue {
  code: string;
  path: string;
  message: string;
}

export interface GeoJsonValidationResult {
  valid: boolean;
  errors: GeoJsonValidationIssue[];
  warnings: GeoJsonValidationIssue[];
  featureCount: number;
  geometryCount: number;
  invalidFeatureCount: number;
  crs: SupportedCrs | string;
  validatedAtUtc: string;
}

export type PointContainmentStatus = 'inside' | 'boundary' | 'outside';

export interface BoundingBox2D {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
}

export interface HaversineDistanceResult {
  kilometres: number;
  metres: number;
}

export interface PolygonAreaResult {
  squareKilometres: number;
  squareMetres: number;
  method: 'spherical-excess-wgs84-mean-radius';
  assumptions: string;
}

export interface SpatialJoinMatch {
  pointIndex: number;
  pointId: string | number | null;
  matchedFeatureId: string | number | null;
  matchedDistrictName: string | null;
  containment: PointContainmentStatus;
}

export interface SimplificationResult<T extends Geometry | Feature | FeatureCollection> {
  accepted: boolean;
  simplified: T | null;
  originalVertexCount: number;
  simplifiedVertexCount: number;
  reductionPct: number;
  tolerance: number;
  toleranceUnit: 'degrees' | 'metres';
  rejectionReason?: string;
}
