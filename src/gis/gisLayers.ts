import type { IndicatorClassification } from '../types/economic';
import type { AdministrativeLevel } from './administrativeTypes';
import type { GisIngestionLifecycle } from './gisIngestionPipeline';
import type { SupportedCrs } from './gisTypes';

export type GisLayerCategory =
  | 'administrative-boundaries'
  | 'district-centroids'
  | 'mandal-boundaries'
  | 'agriculture'
  | 'livestock'
  | 'population'
  | 'roads'
  | 'railways'
  | 'ports'
  | 'airports'
  | 'industrial-areas'
  | 'sezs'
  | 'market-yards'
  | 'water-resources'
  | 'economic-indicators'
  | 'infrastructure-accessibility'
  | 'risk-and-vulnerability';

export type GisLayerAvailability = 'available' | 'pending_validation' | 'missing';

export interface GisLayerDefinition {
  id: string;
  name: string;
  category: GisLayerCategory;
  geometryType: 'Polygon' | 'MultiPolygon' | 'Point' | 'LineString' | 'None';
  administrativeLevel: AdministrativeLevel | 'hub';
  sourceName: string;
  sourceUrl?: string;
  dataClassification: IndicatorClassification;
  validationStatus: 'validated' | 'pending' | 'unverified' | 'unavailable';
  lastUpdatedDate?: string;
  crs: SupportedCrs;
  availabilityStatus: GisLayerAvailability;
  geometryAvailable: boolean;
  dataVersion?: number;
  featureCount?: number;
  coverageSummary?: string;
  sha256?: string;
  ingestionLifecycle?: GisIngestionLifecycle;
  description: string;
  knownLimitations: string;
}

export const GIS_LAYER_REGISTRY: GisLayerDefinition[] = [
  {
    id: 'layer-admin-districts-26',
    name: 'Andhra Pradesh 26 District Boundaries (Illustrative)',
    category: 'administrative-boundaries',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'Internal Analytical Baseline (pending Survey of India)',
    sourceUrl: 'https://surveyofindia.gov.in',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'unverified',
    lastUpdatedDate: '2026-12-27',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: '26 district boundary polygons for choropleth rendering.',
    knownLimitations: 'Synthetic 8-vertex rings around centroids; not legally authoritative Survey of India boundaries.',
  },
  {
    id: 'layer-district-centroids-26',
    name: 'Andhra Pradesh 26 District Centroids',
    category: 'district-centroids',
    geometryType: 'Point',
    administrativeLevel: 'district',
    sourceName: 'Internal Analytical Baseline (AP_DISTRICT_GEO)',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'validated',
    lastUpdatedDate: '2026-12-27',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'WGS84 representative centroids for all 26 current districts.',
    knownLimitations: 'Approximate district HQ / geographic core coordinates.',
  },
  {
    id: 'layer-admin-mandals-679',
    name: 'Andhra Pradesh 679 Mandal Boundaries',
    category: 'mandal-boundaries',
    geometryType: 'None',
    administrativeLevel: 'mandal',
    sourceName: 'Survey of India / AP Revenue Dept / APSAC (Pending)',
    sourceUrl: 'https://surveyofindia.gov.in',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Sub-district mandal administrative boundary polygons (679 statutory mandals).',
    knownLimitations: 'Official mandal polygons are not bundled; no synthetic mandal geometry is generated.',
  },
  {
    id: 'layer-agriculture-gva',
    name: 'District Agriculture GVA Share',
    category: 'agriculture',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'AP Socio-Economic Survey Baseline (DS-001)',
    sourceUrl: 'https://www.ap.gov.in',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'unverified',
    lastUpdatedDate: '2025-03-31',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Primary agriculture GVA share (%) mapped across 26 districts.',
    knownLimitations: 'Uses calibrated 2024–25 baseline shares on synthetic district polygons.',
  },
  {
    id: 'layer-livestock-13',
    name: 'Historical Livestock Census (13 Original Districts)',
    category: 'livestock',
    geometryType: 'None',
    administrativeLevel: 'district',
    sourceName: 'DAHD 18th & 20th Livestock Census (Baseline)',
    sourceUrl: 'https://dahd.nic.in',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'unverified',
    lastUpdatedDate: '2019-10-16',
    crs: 'EPSG:4326',
    availabilityStatus: 'pending_validation',
    geometryAvailable: false,
    description: 'Non-disaggregated 2007 vs 2019 cattle and buffalo census across 13 pre-2022 districts.',
    knownLimitations: 'Bundled 2019 total (14.07M) diverges from official DAHD AP state total (10.82M); 13-district boundary polygons not bundled.',
  },
  {
    id: 'layer-population-26',
    name: 'District Population & Density',
    category: 'population',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'Census of India (2011 Scale Baseline)',
    sourceUrl: 'https://censusindia.gov.in',
    dataClassification: 'ESTIMATED',
    validationStatus: 'pending',
    lastUpdatedDate: '2011-03-31',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'District population (497.99 Lakhs total) mapped to 26 districts.',
    knownLimitations: '2011 Census scale paired with 2024–25 GDDP causes 25/26 PCI mismatches.',
  },
  {
    id: 'layer-roads-osm',
    name: 'National & State Highways Network',
    category: 'roads',
    geometryType: 'None',
    administrativeLevel: 'state',
    sourceName: 'OpenStreetMap / NHAI (Supplementary — Not Official Govt Boundary)',
    sourceUrl: 'https://www.openstreetmap.org',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Highway line network for network-distance routing.',
    knownLimitations: 'OSM vector linework not bundled; straight-line Haversine distance is used as fallback.',
  },
  {
    id: 'layer-railways-osm',
    name: 'Railway Corridors & Stations',
    category: 'railways',
    geometryType: 'None',
    administrativeLevel: 'state',
    sourceName: 'OpenStreetMap / Indian Railways (Supplementary)',
    sourceUrl: 'https://www.openstreetmap.org',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Railway track and station point geometry.',
    knownLimitations: 'Railway vector geometry not bundled.',
  },
  {
    id: 'layer-ports-ap',
    name: 'Major & Non-Major Maritime Ports',
    category: 'ports',
    geometryType: 'Point',
    administrativeLevel: 'hub',
    sourceName: 'AP Maritime Board / Estimated Hub Coordinates',
    dataClassification: 'ESTIMATED',
    validationStatus: 'pending',
    lastUpdatedDate: '2025-01-01',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Visakhapatnam, Kakinada, Machilipatnam, and Krishnapatnam port coordinates.',
    knownLimitations: 'Estimated point coordinates; lacks formal port throughput CSV ingestion.',
  },
  {
    id: 'layer-airports-ap',
    name: 'Commercial Airports',
    category: 'airports',
    geometryType: 'Point',
    administrativeLevel: 'hub',
    sourceName: 'Airports Authority of India / Estimated Hub Coordinates',
    dataClassification: 'ESTIMATED',
    validationStatus: 'pending',
    lastUpdatedDate: '2025-01-01',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Vijayawada and Tirupati airport point locations.',
    knownLimitations: 'Partial airport coverage (2 hubs in AP_HUB_LATLNG).',
  },
  {
    id: 'layer-industrial-areas',
    name: 'APIIC Industrial Parks & Clusters',
    category: 'industrial-areas',
    geometryType: 'None',
    administrativeLevel: 'district',
    sourceName: 'APIIC (Pending Ingestion)',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Polygon/point inventory of APIIC industrial parks.',
    knownLimitations: 'Not yet ingested.',
  },
  {
    id: 'layer-sezs-ap',
    name: 'Special Economic Zones & Industrial Nodes',
    category: 'sezs',
    geometryType: 'Point',
    administrativeLevel: 'hub',
    sourceName: 'APIIC / Estimated SEZ Coordinates',
    dataClassification: 'ESTIMATED',
    validationStatus: 'pending',
    lastUpdatedDate: '2025-01-01',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Sri City, Orvakal Mega Industrial Hub, and Kopparthy Mega Industrial Hub.',
    knownLimitations: 'Point centroids only; SEZ boundary polygons not bundled.',
  },
  {
    id: 'layer-market-yards',
    name: 'Agricultural Market Yards (AMCs)',
    category: 'market-yards',
    geometryType: 'None',
    administrativeLevel: 'mandal',
    sourceName: 'AP Markfed / Agmarknet (Pending Ingestion)',
    sourceUrl: 'https://agrimarket.ap.gov.in',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Geolocated regulated agricultural market yards.',
    knownLimitations: 'Market yard coordinates not yet ingested.',
  },
  {
    id: 'layer-water-resources',
    name: 'River Basins, Reservoirs & Irrigation Canals',
    category: 'water-resources',
    geometryType: 'None',
    administrativeLevel: 'state',
    sourceName: 'AP Water Resources Dept / APSAC (Pending)',
    dataClassification: 'MISSING',
    validationStatus: 'unavailable',
    crs: 'EPSG:4326',
    availabilityStatus: 'missing',
    geometryAvailable: false,
    description: 'Godavari, Krishna, and Penna basin spatial layers.',
    knownLimitations: 'Hydrological vector layers not yet ingested.',
  },
  {
    id: 'layer-economic-indicators',
    name: 'District Economic Performance (DEI, GDDP, PCI, Growth)',
    category: 'economic-indicators',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'AP Economic Intelligence Baseline (DS-001)',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'unverified',
    lastUpdatedDate: '2025-03-31',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Choropleth indicators for DEI, GDDP, PCI, and Real Growth.',
    knownLimitations: 'Illustrative baseline indicators on synthetic district polygons.',
  },
  {
    id: 'layer-infra-accessibility',
    name: 'Infrastructure Accessibility Index',
    category: 'infrastructure-accessibility',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'Derived from AP_DISTRICTS & AP_HUB_LATLNG',
    dataClassification: 'ESTIMATED',
    validationStatus: 'pending',
    lastUpdatedDate: '2026-12-27',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'Composite accessibility score across port, rail, and hub proximity.',
    knownLimitations: 'Uses straight-line Haversine distances and baseline port/rail scores.',
  },
  {
    id: 'layer-risk-vulnerability',
    name: 'Composite Economic Risk & Vulnerability',
    category: 'risk-and-vulnerability',
    geometryType: 'Polygon',
    administrativeLevel: 'district',
    sourceName: 'Derived Analytical Risk Engine (src/utils/analytics.ts)',
    dataClassification: 'ILLUSTRATIVE',
    validationStatus: 'unverified',
    lastUpdatedDate: '2026-12-27',
    crs: 'EPSG:4326',
    availabilityStatus: 'available',
    geometryAvailable: true,
    description: 'District composite risk score combining structural and volatility factors.',
    knownLimitations: 'Derived from illustrative district baseline indicators.',
  },
];
