import type { IndicatorClassification } from '../types/economic';
import type { AdministrativeLevel } from './administrativeTypes';
import type { SupportedCrs } from './gisTypes';

export type GisSourceDownloadStatus =
  | 'acquired'
  | 'portal_login_required'
  | 'departmental_portal_only'
  | 'clipping_required'
  | 'pending_acquisition'
  | 'unavailable';

export interface GisSourceRecord {
  id: string;
  organization: string;
  datasetTitle: string;
  officialUrl: string;
  downloadOrApiMethod: string;
  geographicCoverage: string;
  administrativeLevel: AdministrativeLevel | 'hub';
  geometryType: 'Polygon' | 'MultiPolygon' | 'LineString' | 'Point' | 'Tabular' | 'Mixed';
  crs: SupportedCrs | 'N/A (Tabular)';
  publicationOrUpdateDate: string;
  licenseOrAccessConditions: string;
  downloadStatus: GisSourceDownloadStatus;
  validationStatus: 'validated' | 'pending' | 'unverified' | 'unavailable';
  provenanceClassification: IndicatorClassification;
  accessBarrier: string;
  targetLayerId: string;
}

export const OFFICIAL_GIS_SOURCE_REGISTRY: GisSourceRecord[] = [
  {
    id: 'SRC-SOI-DIST-26',
    organization: 'Survey of India (Department of Science & Technology, GoI)',
    datasetTitle: 'Administrative Boundary Database (ABDB) — District Boundaries',
    officialUrl: 'https://onlinemaps.surveyofindia.gov.in',
    downloadOrApiMethod: 'Authenticated web portal download (.shp / geodatabase)',
    geographicCoverage: 'India / Andhra Pradesh (26 post-2022 districts)',
    administrativeLevel: 'district',
    geometryType: 'MultiPolygon',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: '2022-04-04 (post-AP reorganisation)',
    licenseOrAccessConditions:
      'National Geospatial Policy / Survey of India Open Series terms; requires Indian user registration and mobile OTP login.',
    downloadStatus: 'portal_login_required',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier:
      'Interactive portal login required; cannot be fetched anonymously in CI/automated pipeline. Built-in 26-district rings remain ILLUSTRATIVE.',
    targetLayerId: 'layer-admin-districts-26',
  },
  {
    id: 'SRC-APSAC-MANDAL-679',
    organization: 'Andhra Pradesh Space Applications Centre (APSAC, ITE&C Dept)',
    datasetTitle: 'AP GIS Portal — 679 Mandal Administrative Boundaries',
    officialUrl: 'https://apsac.ap.gov.in',
    downloadOrApiMethod: 'ArcGIS REST / Web GIS portal (departmental access)',
    geographicCoverage: 'Andhra Pradesh (679 statutory mandals)',
    administrativeLevel: 'mandal',
    geometryType: 'MultiPolygon',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: '2022-04-04',
    licenseOrAccessConditions:
      'Government of Andhra Pradesh non-commercial governance, planning, and research terms.',
    downloadStatus: 'departmental_portal_only',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier:
      'No public bulk GeoJSON/Shapefile download endpoint; requires departmental authorization.',
    targetLayerId: 'layer-admin-mandals-679',
  },
  {
    id: 'SRC-AP-GAZETTE-2022',
    organization: 'Government of Andhra Pradesh (Revenue Department)',
    datasetTitle: 'AP Reorganisation Gazette Notifications (G.O.Ms.No. 165–192)',
    officialUrl: 'https://ap.gov.in',
    downloadOrApiMethod: 'Official Gazette PDF notifications (tabular)',
    geographicCoverage: 'Andhra Pradesh (26 districts, 679 mandals)',
    administrativeLevel: 'mandal',
    geometryType: 'Tabular',
    crs: 'N/A (Tabular)',
    publicationOrUpdateDate: '2022-04-04',
    licenseOrAccessConditions: 'Public Government of Andhra Pradesh Gazette record.',
    downloadStatus: 'pending_acquisition',
    validationStatus: 'pending',
    provenanceClassification: 'OFFICIAL_PENDING_VALIDATION',
    accessBarrier:
      'Gazette PDFs require structured extraction and mandal-by-mandal verification against the 679 statutory count.',
    targetLayerId: 'layer-admin-mandals-679',
  },
  {
    id: 'SRC-OSM-GEOFABRIK-ROADS',
    organization: 'OpenStreetMap / Geofabrik GmbH',
    datasetTitle: 'India Southern Zone — Road & Highway Network (Supplementary)',
    officialUrl: 'https://download.geofabrik.de/asia/india/southern-zone.html',
    downloadOrApiMethod: 'Bulk HTTPS download (.osm.pbf ~536 MB, .shp.zip ~1.2 GB, .gpkg.zip ~1.2 GB)',
    geographicCoverage: 'Southern India (requires spatial clipping to Andhra Pradesh)',
    administrativeLevel: 'state',
    geometryType: 'LineString',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: 'Continuous daily updates',
    licenseOrAccessConditions:
      'Open Database License (ODbL 1.0) — supplementary community data; must attribute © OpenStreetMap contributors.',
    downloadStatus: 'clipping_required',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier:
      '1.2 GB Southern Zone archive exceeds repo/browser bundle limits; requires offline clipping to AP extent and GeoJSON conversion.',
    targetLayerId: 'layer-roads-osm',
  },
  {
    id: 'SRC-OSM-GEOFABRIK-RAIL',
    organization: 'OpenStreetMap / Geofabrik GmbH (Supplementary)',
    datasetTitle: 'India Southern Zone — Railway Lines & Stations',
    officialUrl: 'https://download.geofabrik.de/asia/india/southern-zone.html',
    downloadOrApiMethod: 'Bulk HTTPS download (.shp.zip / .gpkg.zip)',
    geographicCoverage: 'Southern India (requires clipping to Andhra Pradesh)',
    administrativeLevel: 'state',
    geometryType: 'LineString',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: 'Continuous daily updates',
    licenseOrAccessConditions: 'ODbL 1.0 (© OpenStreetMap contributors); not an official Indian Railways dataset.',
    downloadStatus: 'clipping_required',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier:
      'Requires extraction from Southern Zone archive and topology validation before network-routing use.',
    targetLayerId: 'layer-railways-osm',
  },
  {
    id: 'SRC-APMB-PORTS',
    organization: 'Andhra Pradesh Maritime Board (APMB)',
    datasetTitle: 'Major & Non-Major Maritime Ports Directory',
    officialUrl: 'https://apmaritime.in',
    downloadOrApiMethod: 'Portal directory / manual coordinate verification',
    geographicCoverage: 'Andhra Pradesh coastal districts (4 hubs currently in AP_HUB_LATLNG)',
    administrativeLevel: 'hub',
    geometryType: 'Point',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: '2025-01-01',
    licenseOrAccessConditions: 'Public government reference; coordinates currently estimated in app.',
    downloadStatus: 'acquired',
    validationStatus: 'pending',
    provenanceClassification: 'ESTIMATED',
    accessBarrier:
      'Point coordinates in AP_HUB_LATLNG are estimated hubs; formal port polygon/throughput CSV ingestion is pending.',
    targetLayerId: 'layer-ports-ap',
  },
  {
    id: 'SRC-AAI-AIRPORTS',
    organization: 'Airports Authority of India (AAI)',
    datasetTitle: 'Commercial Airports in Andhra Pradesh',
    officialUrl: 'https://www.aai.aero',
    downloadOrApiMethod: 'Portal directory / manual coordinate verification',
    geographicCoverage: 'Andhra Pradesh (2 hubs in AP_HUB_LATLNG: Vijayawada, Tirupati)',
    administrativeLevel: 'hub',
    geometryType: 'Point',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: '2025-01-01',
    licenseOrAccessConditions: 'Public aviation directory; coordinates currently estimated in app.',
    downloadStatus: 'acquired',
    validationStatus: 'pending',
    provenanceClassification: 'ESTIMATED',
    accessBarrier:
      'Partial coverage (Visakhapatnam, Rajahmundry, Kadapa, Kurnool airports not yet ingested as verified GeoJSON).',
    targetLayerId: 'layer-airports-ap',
  },
  {
    id: 'SRC-APIIC-PARKS-SEZ',
    organization: 'Andhra Pradesh Industrial Infrastructure Corporation (APIIC)',
    datasetTitle: 'APIIC Industrial Parks, SEZs & Mega Industrial Nodes',
    officialUrl: 'https://apiic.in',
    downloadOrApiMethod: 'APIIC GIS / directory portal (manual export required)',
    geographicCoverage: 'Andhra Pradesh (3 estimated nodes in AP_HUB_LATLNG)',
    administrativeLevel: 'hub',
    geometryType: 'Point',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: '2025-01-01',
    licenseOrAccessConditions: 'Government of AP agency directory.',
    downloadStatus: 'pending_acquisition',
    validationStatus: 'pending',
    provenanceClassification: 'ESTIMATED',
    accessBarrier:
      'Full APIIC industrial park boundary polygons are not publicly downloadable as bulk GeoJSON.',
    targetLayerId: 'layer-sezs-ap',
  },
  {
    id: 'SRC-APMARKFED-AMC',
    organization: 'AP Markfed / Directorate of Agricultural Marketing (Agmarknet)',
    datasetTitle: 'Regulated Agricultural Market Yards (AMCs)',
    officialUrl: 'https://agrimarket.ap.gov.in',
    downloadOrApiMethod: 'Portal directory (no bulk spatial GeoJSON API verified)',
    geographicCoverage: 'Andhra Pradesh',
    administrativeLevel: 'mandal',
    geometryType: 'Point',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: 'Pending',
    licenseOrAccessConditions: 'Public agricultural marketing portal.',
    downloadStatus: 'pending_acquisition',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier: 'Geocoded market yard coordinates not yet acquired.',
    targetLayerId: 'layer-market-yards',
  },
  {
    id: 'SRC-APWRD-WATER',
    organization: 'AP Water Resources Department / APSAC / India-WRIS',
    datasetTitle: 'River Basins, Reservoirs & Irrigation Canals',
    officialUrl: 'https://apsac.ap.gov.in',
    downloadOrApiMethod: 'APSAC / India-WRIS Web GIS',
    geographicCoverage: 'Andhra Pradesh (Godavari, Krishna, Penna basins)',
    administrativeLevel: 'state',
    geometryType: 'MultiPolygon',
    crs: 'EPSG:4326',
    publicationOrUpdateDate: 'Pending',
    licenseOrAccessConditions: 'Government water resources spatial portal (non-commercial).',
    downloadStatus: 'departmental_portal_only',
    validationStatus: 'unavailable',
    provenanceClassification: 'MISSING',
    accessBarrier: 'Vector basin/reservoir shapefiles not publicly downloadable without portal authorization.',
    targetLayerId: 'layer-water-resources',
  },
];

export interface GisSourceRegistrySummary {
  totalSources: number;
  byDownloadStatus: Record<GisSourceDownloadStatus, number>;
  byClassification: Record<IndicatorClassification, number>;
}

export function getGisSourceRegistry(): GisSourceRecord[] {
  return [...OFFICIAL_GIS_SOURCE_REGISTRY];
}

export function getGisSourcesByClassification(
  classification: IndicatorClassification
): GisSourceRecord[] {
  return OFFICIAL_GIS_SOURCE_REGISTRY.filter((s) => s.provenanceClassification === classification);
}

export function getGisSourcesSummary(): GisSourceRegistrySummary {
  const byDownloadStatus: Record<GisSourceDownloadStatus, number> = {
    acquired: 0,
    portal_login_required: 0,
    departmental_portal_only: 0,
    clipping_required: 0,
    pending_acquisition: 0,
    unavailable: 0,
  };
  const byClassification: Record<IndicatorClassification, number> = {
    OFFICIAL_VERIFIED: 0,
    OFFICIAL_PENDING_VALIDATION: 0,
    DERIVED_FROM_OFFICIAL: 0,
    ESTIMATED: 0,
    ILLUSTRATIVE: 0,
    MISSING: 0,
  };

  for (const s of OFFICIAL_GIS_SOURCE_REGISTRY) {
    byDownloadStatus[s.downloadStatus] += 1;
    byClassification[s.provenanceClassification] += 1;
  }

  return {
    totalSources: OFFICIAL_GIS_SOURCE_REGISTRY.length,
    byDownloadStatus,
    byClassification,
  };
}
