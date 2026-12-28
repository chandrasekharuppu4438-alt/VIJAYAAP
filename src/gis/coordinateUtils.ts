import type { BoundingBox2D, SupportedCrs } from './gisTypes';

/** Mean Earth radius in metres (IUGG / WGS84 mean radius R1 = 6,371,008.8 m) */
export const EARTH_RADIUS_METRES = 6_371_008.8;
export const EARTH_RADIUS_KM = 6_371.0088;

/** Web Mercator semi-major axis (WGS84 a = 6,378,137.0 m) & max latitude (~85.05112878°) */
export const WEB_MERCATOR_RADIUS_M = 6_378_137.0;
export const WEB_MERCATOR_MAX_LAT = 85.05112877980659;
export const WEB_MERCATOR_MAX_EXTENT_M = Math.PI * WEB_MERCATOR_RADIUS_M;

/** Approximate geographic bounding box of Andhra Pradesh (EPSG:4326) */
export const AP_SPATIAL_EXTENT: BoundingBox2D = {
  minLng: 76.7,
  minLat: 12.5,
  maxLng: 84.8,
  maxLat: 19.3,
};

export function assertSupportedCrs(crs: string): SupportedCrs {
  const normalized = crs.trim().toUpperCase();
  if (normalized === 'EPSG:4326' || normalized === 'CRS84' || normalized === 'OGC:CRS84') {
    return 'EPSG:4326';
  }
  if (normalized === 'EPSG:3857' || normalized === 'EPSG:900913') {
    return 'EPSG:3857';
  }
  throw new Error(`Unsupported Coordinate Reference System: "${crs}". Supported CRSs are EPSG:4326 and EPSG:3857.`);
}

export function isValidLngLat(lng: number, lat: number): boolean {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

export function isValidWebMercatorXY(x: number, y: number): boolean {
  return (
    Number.isFinite(x) &&
    Number.isFinite(y) &&
    Math.abs(x) <= WEB_MERCATOR_MAX_EXTENT_M + 1e-6 &&
    Math.abs(y) <= WEB_MERCATOR_MAX_EXTENT_M + 1e-6
  );
}

export function epsg4326To3857(lng: number, lat: number): [number, number] {
  if (!isValidLngLat(lng, lat)) {
    throw new Error(`Invalid EPSG:4326 coordinate: [${lng}, ${lat}].`);
  }
  const clampedLat = Math.max(-WEB_MERCATOR_MAX_LAT, Math.min(WEB_MERCATOR_MAX_LAT, lat));
  const x = (lng * Math.PI * WEB_MERCATOR_RADIUS_M) / 180;
  const latRad = (clampedLat * Math.PI) / 180;
  const y = WEB_MERCATOR_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + latRad / 2));
  return [x, y];
}

export function epsg3857To4326(x: number, y: number): [number, number] {
  if (!isValidWebMercatorXY(x, y)) {
    throw new Error(`Invalid EPSG:3857 coordinate: [${x}, ${y}].`);
  }
  const lng = (x / WEB_MERCATOR_RADIUS_M) * (180 / Math.PI);
  const lat =
    (2 * Math.atan(Math.exp(y / WEB_MERCATOR_RADIUS_M)) - Math.PI / 2) * (180 / Math.PI);
  return [lng, lat];
}

export function isWithinAndhraPradeshExtent(lng: number, lat: number): boolean {
  return (
    isValidLngLat(lng, lat) &&
    lng >= AP_SPATIAL_EXTENT.minLng &&
    lng <= AP_SPATIAL_EXTENT.maxLng &&
    lat >= AP_SPATIAL_EXTENT.minLat &&
    lat <= AP_SPATIAL_EXTENT.maxLat
  );
}
