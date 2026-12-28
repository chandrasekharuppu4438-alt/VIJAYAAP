import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  CanonicalDistrict26,
  DatasetQualityScorecard,
  DistrictCrosswalkSummary,
  DistrictFiscalAvailabilityRow,
  DistrictGddp2023_24,
  GeoValidationReport,
  HistoricalSplitEvent,
  Livestock13District2019,
  Livestock26DistrictHarmonizationRow,
  LivestockStateSeriesRow,
  MandalCrosswalkRecord,
  SectoralDomainCoverageRecord,
  SnapshotManifest,
  StateFiscalYearSummary,
  StateRevenueHeadRow,
  StateSectoralExpenditureRow,
} from '../../ch6/pipeline/types';
import { CH6_OFFICIAL_SOURCES } from '../../ch6/pipeline/sourceRegistry';
import type { AdvancedIntelligenceModelReady } from '../../ch6/analytics/advancedIntelligence';
import type {
  IntegratedModuleBinding,
  MetricProvenance,
  PlatformModuleId,
  ProvenanceTaggedValue,
} from './types';

export interface Ch7IntegratedDataStore {
  loadedAt: string;
  workspaceRoot: string;
  manifest: SnapshotManifest;
  rawChecksumAudit: Array<{
    datasetId: string;
    relativePath: string;
    expectedSha256: string;
    actualSha256: string;
    verified: boolean;
    bytes: number;
  }>;
  allRawChecksumsValid: boolean;
  officialSources: typeof CH6_OFFICIAL_SOURCES;
  // Cleaned Datasets (10)
  districts26Master: CanonicalDistrict26[];
  districts26Gddp2023_24: DistrictGddp2023_24[];
  historicalSplitsAp: HistoricalSplitEvent[];
  livestock13Census2019: Livestock13District2019[];
  livestockStateSeries2007_2019: LivestockStateSeriesRow[];
  stateFiscalHeadline: StateFiscalYearSummary[];
  stateRevenueHeads: StateRevenueHeadRow[];
  stateSectoralAllocations: StateSectoralExpenditureRow[];
  sectoralDomains10: SectoralDomainCoverageRecord[];
  // Derived & Model-Ready Datasets
  gisValidationReports: GeoValidationReport[];
  mandalCrosswalkLgd: MandalCrosswalkRecord[];
  districtCrosswalk13to26: DistrictCrosswalkSummary[];
  livestock26Harmonization: Livestock26DistrictHarmonizationRow[];
  districtFiscalAvailability: DistrictFiscalAvailabilityRow[];
  qualityScorecards: DatasetQualityScorecard[];
  advancedIntelligence: AdvancedIntelligenceModelReady;
  // Centralized Module Bindings (11 platform modules)
  moduleBindings: IntegratedModuleBinding[];
  datasetShaMap: Record<string, string>;
}

let cachedStore: { root: string; store: Ch7IntegratedDataStore } | null = null;

function sha256File(filePath: string): string {
  const hash = crypto.createHash('sha256');
  const data = fs.readFileSync(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function readJsonStrict<T>(workspaceRoot: string, relPath: string): T {
  const fullPath = path.resolve(workspaceRoot, relPath);
  if (!fullPath.startsWith(path.resolve(workspaceRoot) + path.sep)) {
    throw new Error(`Path confinement violation: ${relPath}`);
  }
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Required Chapter 6 artifact missing: ${relPath}`);
  }
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

export function tagValue<T>(
  value: T | null,
  provenance: MetricProvenance
): ProvenanceTaggedValue<T> {
  return { value, provenance };
}

export function buildModuleBindings(
  manifest: SnapshotManifest,
  mandalCount: number
): IntegratedModuleBinding[] {
  const byId = new Map(manifest.datasets.map((d) => [d.datasetId, d]));
  const pickDigests = (ids: string[]): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const id of ids) {
      const ds = byId.get(id);
      if (ds) out[id] = ds.sha256;
    }
    return out;
  };
  const countRows = (ids: string[]): number =>
    ids.reduce((acc, id) => {
      if (id === 'ch6_mandal_crosswalk_lgd') return acc + mandalCount;
      return acc + (byId.get(id)?.recordCount ?? 0);
    }, 0);

  const specs: Array<{
    moduleId: PlatformModuleId;
    moduleName: string;
    datasets: string[];
    reliability: IntegratedModuleBinding['dataReliabilityStatus'];
    gaps: string[];
  }> = [
    {
      moduleId: 'executive_dashboard',
      moduleName: 'Executive Dashboard (State Economic Intelligence)',
      datasets: [
        'ch6_districts_26_gddp_2023_24',
        'ch6_state_fiscal_headline',
        'ch6_sectoral_domains_10_registry',
        'ch6_quality_scorecards',
      ],
      reliability: 'VERIFIED_DISTRICT',
      gaps: ['26-district constant-price GDDP series and district-level sectoral GVA await DES Excel tables.'],
    },
    {
      moduleId: 'district_comparator',
      moduleName: 'District Comparator & 26-District Explorer',
      datasets: [
        'ch6_districts_26_gddp_2023_24',
        'ch6_districts_26_master',
        'ch6_district_crosswalk_13_to_26',
        'ch6_historical_splits_ap',
      ],
      reliability: 'VERIFIED_DISTRICT',
      gaps: ['District ASI, PLFS employment, UDISE+ education, and NFHS-5 health tables remain pending official upload.'],
    },
    {
      moduleId: 'gis_spatial_intelligence',
      moduleName: 'GIS & Spatial Intelligence',
      datasets: [
        'ch6_ap_26_districts_dissolved',
        'ch6_gis_validation_reports',
        'ch6_mandal_crosswalk_lgd',
        'ch6_districts_26_master',
      ],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: [
        '18 urban/post-2022/post-2025 mandal splits lack open cadastral polygons (670/688 open polygons available; 9 missing vs 679 April-2022 Gazette).',
        '17,954 LGD villages are an administrative directory, not village cadastral polygons.',
      ],
    },
    {
      moduleId: 'livestock_analytics',
      moduleName: 'Livestock & Rural Economy Analytics',
      datasets: [
        'ch6_livestock_13_census_2019',
        'ch6_livestock_state_series_2007_2019',
        'ch6_livestock_26_harmonization',
        'ch6_district_crosswalk_13_to_26',
      ],
      reliability: 'VERIFIED_STATE_AND_13_DISTRICT',
      gaps: [
        '26-district historical livestock headcounts remain explicitly null pending DAHD 2019 mandal microdata or 21st Livestock Census (2024–25) district tables.',
      ],
    },
    {
      moduleId: 'fiscal_intelligence',
      moduleName: 'Fiscal Intelligence & Sustainability',
      datasets: [
        'ch6_state_fiscal_headline',
        'ch6_state_revenue_heads',
        'ch6_state_sectoral_allocations',
        'ch6_district_fiscal_availability',
      ],
      reliability: 'VERIFIED_STATE_AND_13_DISTRICT',
      gaps: [
        'Audited 26-district treasury receipts, capex, and scheme disbursements remain null pending AP CFMS departmental exports.',
        'Salaries line item is NA in AP Budget / PRS committed expenditure tables.',
      ],
    },
    {
      moduleId: 'sectoral_economic_analytics',
      moduleName: 'Sectoral Economic Analytics',
      datasets: [
        'ch6_sectoral_domains_10_registry',
        'ch6_state_sectoral_allocations',
        'ch6_districts_26_gddp_2023_24',
      ],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: ['3-sector (Agriculture, Industry, Services) GVA is verified at state level (2024–25 FAE) but unavailable at 26-district level.'],
    },
    {
      moduleId: 'investment_opportunity_analysis',
      moduleName: 'Investment Opportunity & Prioritization Engine',
      datasets: [
        'ch6_districts_26_gddp_2023_24',
        'ch6_districts_26_master',
        'ch6_ap_26_districts_dissolved',
        'ch6_state_fiscal_headline',
        'ch6_sectoral_domains_10_registry',
      ],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: [
        'Composite Investment Priority Index is a transparent heuristic decision-support framework (NOT an official Government of AP ranking).',
        'DPIIT IEM, RBI BSR CD ratios, and APIIC industrial land parcel data remain pending official upload.',
      ],
    },
    {
      moduleId: 'forecasting_engines',
      moduleName: 'Economic Forecasting (2030–31, 2034 & 2047)',
      datasets: ['ch6_districts_26_gddp_2023_24', 'ch6_advanced_economic_intelligence'],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: ['Post-2022 26-district official DES series has <3 annual observations; forecasts are conditional scenario projections with explicit uncertainty bands.'],
    },
    {
      moduleId: 'vision_2047_digital_twin',
      moduleName: 'Vision 2047 Digital Twin',
      datasets: [
        'ch6_advanced_economic_intelligence',
        'ch6_districts_26_gddp_2023_24',
        'ch6_state_fiscal_headline',
      ],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: ['Vision 2047 trajectories are conditional constant-price FY 2023–24 models (±24% to ±35% uncertainty band at 2047).'],
    },
    {
      moduleId: 'policy_simulation',
      moduleName: 'Policy & Investment Scenario Lab',
      datasets: [
        'ch6_districts_26_gddp_2023_24',
        'ch6_state_fiscal_headline',
        'ch6_state_sectoral_allocations',
      ],
      reliability: 'MIXED_OFFICIAL_AND_PENDING',
      gaps: ['Multipliers and jobs/Cr parameters are configurable explicit assumptions, not empirically calibrated district IO tables.'],
    },
    {
      moduleId: 'agentic_ai_research',
      moduleName: 'Agentic AI Research Orchestrator (7 Workflows)',
      datasets: [
        'ch6_districts_26_gddp_2023_24',
        'ch6_livestock_13_census_2019',
        'ch6_state_fiscal_headline',
        'ch6_mandal_crosswalk_lgd',
        'ch6_quality_scorecards',
        'ch6_advanced_economic_intelligence',
      ],
      reliability: 'VERIFIED_DISTRICT',
      gaps: ['All numeric claims are citation-audited against SHA-256 verified artifacts; human approval is required for policy recommendations.'],
    },
  ];

  return specs.map((s) => ({
    moduleId: s.moduleId,
    moduleName: s.moduleName,
    connectedDatasetIds: s.datasets,
    verifiedRecordsBound: countRows(s.datasets),
    sha256Digests: pickDigests(s.datasets),
    dataReliabilityStatus: s.reliability,
    unavailableOfficialGaps: s.gaps,
  }));
}

export function loadCh7IntegratedDataStore(
  workspaceRoot: string = process.cwd(),
  forceReload = false
): Ch7IntegratedDataStore {
  const absRoot = path.resolve(workspaceRoot);
  if (!forceReload && cachedStore && cachedStore.root === absRoot) {
    return cachedStore.store;
  }

  const manifest = readJsonStrict<SnapshotManifest>(
    absRoot,
    'ch6/data/snapshots/v6.0.0-snapshot-manifest.json'
  );

  // Verify SHA-256 integrity of all 13 raw dataset entries in the v6.0.0 manifest
  const rawEntries = manifest.datasets.filter((d) => d.layer === 'raw');
  const rawChecksumAudit = rawEntries.map((entry) => {
    const fullPath = path.resolve(absRoot, entry.relativePath);
    const exists = fs.existsSync(fullPath);
    const actualSha256 = exists ? sha256File(fullPath) : 'FILE_MISSING';
    return {
      datasetId: entry.datasetId,
      relativePath: entry.relativePath,
      expectedSha256: entry.sha256,
      actualSha256,
      verified: exists && actualSha256 === entry.sha256,
      bytes: entry.bytes,
    };
  });

  const districts26Master = readJsonStrict<CanonicalDistrict26[]>(
    absRoot,
    'ch6/data/cleaned/districts_26_lgd_master.json'
  );
  const districts26Gddp2023_24 = readJsonStrict<DistrictGddp2023_24[]>(
    absRoot,
    'ch6/data/cleaned/ap_26_districts_gddp_2023_24.json'
  );
  const historicalSplitsAp = readJsonStrict<HistoricalSplitEvent[]>(
    absRoot,
    'ch6/data/cleaned/historical_ap_district_splits.json'
  );
  const livestock13Census2019 = readJsonStrict<Livestock13District2019[]>(
    absRoot,
    'ch6/data/cleaned/livestock_13_districts_2019.json'
  );
  const livestockStateSeries2007_2019 = readJsonStrict<LivestockStateSeriesRow[]>(
    absRoot,
    'ch6/data/cleaned/livestock_state_series_2007_2019.json'
  );
  const stateFiscalHeadline = readJsonStrict<StateFiscalYearSummary[]>(
    absRoot,
    'ch6/data/cleaned/ap_state_fiscal_headline_2022_2026.json'
  );
  const stateRevenueHeads = readJsonStrict<StateRevenueHeadRow[]>(
    absRoot,
    'ch6/data/cleaned/ap_state_revenue_heads_2022_2025.json'
  );
  const stateSectoralAllocations = readJsonStrict<StateSectoralExpenditureRow[]>(
    absRoot,
    'ch6/data/cleaned/ap_state_sectoral_allocations_2022_2025.json'
  );
  const sectoralDomains10 = readJsonStrict<SectoralDomainCoverageRecord[]>(
    absRoot,
    'ch6/data/cleaned/sectoral_domains_10_coverage.json'
  );

  const rawGisReports = readJsonStrict<
    GeoValidationReport[] | Record<string, GeoValidationReport>
  >(absRoot, 'ch6/data/derived/gis_validation_reports.json');
  const gisValidationReports: GeoValidationReport[] = Array.isArray(rawGisReports)
    ? rawGisReports
    : Object.values(rawGisReports);
  const mandalCrosswalkLgd = readJsonStrict<MandalCrosswalkRecord[]>(
    absRoot,
    'ch6/data/derived/mandal_crosswalk_lgd.json'
  );
  const districtCrosswalk13to26 = readJsonStrict<DistrictCrosswalkSummary[]>(
    absRoot,
    'ch6/data/derived/district_crosswalk_13_to_26.json'
  );
  const livestock26Harmonization = readJsonStrict<Livestock26DistrictHarmonizationRow[]>(
    absRoot,
    'ch6/data/derived/livestock_26_district_harmonization.json'
  );
  const districtFiscalAvailability = readJsonStrict<DistrictFiscalAvailabilityRow[]>(
    absRoot,
    'ch6/data/derived/district_fiscal_availability.json'
  );
  const qualityScorecards = readJsonStrict<DatasetQualityScorecard[]>(
    absRoot,
    'ch6/data/derived/quality_scorecards.json'
  );
  const advancedIntelligence = readJsonStrict<AdvancedIntelligenceModelReady>(
    absRoot,
    'ch6/data/model-ready/advanced_economic_intelligence.json'
  );

  const datasetShaMap: Record<string, string> = {};
  for (const ds of manifest.datasets) {
    datasetShaMap[ds.datasetId] = ds.sha256;
  }

  const moduleBindings = buildModuleBindings(manifest, mandalCrosswalkLgd.length);

  const store: Ch7IntegratedDataStore = {
    loadedAt: new Date().toISOString(),
    workspaceRoot: absRoot,
    manifest,
    rawChecksumAudit,
    allRawChecksumsValid: rawChecksumAudit.every((r) => r.verified),
    officialSources: CH6_OFFICIAL_SOURCES,
    districts26Master,
    districts26Gddp2023_24,
    historicalSplitsAp,
    livestock13Census2019,
    livestockStateSeries2007_2019,
    stateFiscalHeadline,
    stateRevenueHeads,
    stateSectoralAllocations,
    sectoralDomains10,
    gisValidationReports,
    mandalCrosswalkLgd,
    districtCrosswalk13to26,
    livestock26Harmonization,
    districtFiscalAvailability,
    qualityScorecards,
    advancedIntelligence,
    moduleBindings,
    datasetShaMap,
  };

  cachedStore = { root: absRoot, store };
  return store;
}
