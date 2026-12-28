import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { AP_DISTRICTS } from '../../src/data/apDistricts.ts';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../../src/utils/analytics.ts';
import { loadCh7IntegratedDataStore, type Ch7IntegratedDataStore } from '../../ch7/core/dataIntegrationLayer.ts';
import {
  buildAll26DistrictProfiles,
} from '../../ch7/engines/districtIntelligenceEngine.ts';
import {
  buildInvestmentPrioritization,
} from '../../ch7/engines/investmentPrioritizationEngine.ts';
import {
  buildGisSpatialIntelligence,
  buildLivestockHistoricalIntelligence,
} from '../../ch7/engines/livestockAndGisEngine.ts';
import {
  mapCh7StatusToEpistemicClass,
  UNIFIED_CONTRACT_VERSION,
  type DataEpistemicClass,
  type UnifiedDistrictRecord,
  type UnifiedMetricValue,
  type UnifiedProvenanceRecord,
} from '../contracts/unifiedContracts.ts';
import type { ProvenanceTaggedValue } from '../../ch7/core/types.ts';

export interface RawChecksumVerificationRow {
  datasetId: string;
  relativePath: string;
  expectedSha256: string;
  recomputedSha256: string;
  expectedBytes: number;
  actualBytes: number;
  verified: boolean;
}

export interface OfficialDataFoundationService {
  workspaceRoot: string;
  store: Ch7IntegratedDataStore;
  verifyAll13RawDatasets(): {
    snapshotVersion: string;
    totalEntriesChecked: number;
    uniquePhysicalFiles: number;
    allVerified: boolean;
    records: RawChecksumVerificationRow[];
  };
  getUnifiedDistrictRecords(filters?: {
    region?: 'North Andhra' | 'Coastal Andhra' | 'Rayalaseema';
    search?: string;
  }): UnifiedDistrictRecord[];
  getUnifiedDistrictById(districtId: string): UnifiedDistrictRecord | null;
  getHistoricalLivestockSummary(): ReturnType<typeof buildLivestockHistoricalIntelligence>;
  getStateFiscalSummary(): {
    epistemicClass: DataEpistemicClass;
    stateFiscalHeadline: Ch7IntegratedDataStore['stateFiscalHeadline'];
    stateRevenueHeads: Ch7IntegratedDataStore['stateRevenueHeads'];
    stateSectoralAllocations: Ch7IntegratedDataStore['stateSectoralAllocations'];
    fiscalSustainability: Ch7IntegratedDataStore['advancedIntelligence']['fiscalSustainability'];
    districtFiscalAvailability: {
      status: 'UNAVAILABLE_OFFICIAL_DATA';
      note: string;
    };
  };
  getDataQualityAndProvenanceRegistry(): {
    snapshotVersion: string;
    generatedAt: string;
    overallQualityScore: number;
    allRawChecksumsValid: boolean;
    rawChecksumAudit: Ch7IntegratedDataStore['rawChecksumAudit'];
    officialSources: Ch7IntegratedDataStore['officialSources'];
    qualityScorecards: Ch7IntegratedDataStore['qualityScorecards'];
    moduleBindings: Ch7IntegratedDataStore['moduleBindings'];
    sectoralDomains10: Ch7IntegratedDataStore['sectoralDomains10'];
  };
}

function toUnifiedMetric<T>(
  tagged: ProvenanceTaggedValue<T>,
  snapshotVersion: string,
  geographyLevel: UnifiedProvenanceRecord['geographyLevel'],
  unavailableReason?: string
): UnifiedMetricValue<T> {
  const status = mapCh7StatusToEpistemicClass(tagged.provenance.validationStatus);
  return {
    value: tagged.value,
    status,
    unavailableReason: status === 'UNAVAILABLE_OFFICIAL_DATA' ? (unavailableReason ?? tagged.provenance.notes ?? 'Official district-level dataset not yet published.') : undefined,
    provenance: {
      contractVersion: UNIFIED_CONTRACT_VERSION,
      snapshotVersion,
      sourceId: tagged.provenance.sourceId,
      sourceAuthority: tagged.provenance.sourceAuthority,
      datasetPath: tagged.provenance.datasetPath,
      sha256: tagged.provenance.sha256,
      reportingPeriod: tagged.provenance.reportingPeriod,
      geographyLevel,
      epistemicClass: status,
      unit: tagged.provenance.unit,
      transformationNote: tagged.provenance.notes,
    },
  };
}

/**
 * Reusable Chapter 6 Official Data Foundation Adapter.
 * Directly reads verified Chapter 6 artifacts without duplicating any raw files.
 */
export function createOfficialDataFoundationService(
  workspaceRoot: string = process.cwd()
): OfficialDataFoundationService {
  const store = loadCh7IntegratedDataStore(workspaceRoot);
  const profiles = buildAll26DistrictProfiles(store);
  const prioritization = buildInvestmentPrioritization(store, profiles);
  const livestock = buildLivestockHistoricalIntelligence(store);
  const gis = buildGisSpatialIntelligence(store, profiles, prioritization.priorityCorridors);
  void gis;

  const originalAnalytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);
  const originalById = new Map(originalAnalytics.map((a) => [a.district.id, a]));
  const rankById = new Map(prioritization.districtRankings.map((r) => [r.districtId, r]));
  const snapshotVersion = store.manifest.snapshotVersion;

  const unifiedRecords: UnifiedDistrictRecord[] = profiles.map((p) => {
    const orig = originalById.get(p.districtId);
    const inv = rankById.get(p.districtId);
    if (!orig) {
      throw new Error(`Canonical district ID mismatch: ${p.districtId} not found in Chapters 1–5 AP_DISTRICTS`);
    }
    if (!inv) {
      throw new Error(`Investment ranking missing for canonical district: ${p.districtId}`);
    }

    return {
      identity: {
        districtId: p.districtId,
        legacyCode: orig.district.code,
        lgdDistrictCode: p.lgdDistrictCode,
        districtName: p.districtName,
        headquarters: orig.district.headquarters,
        region: p.region,
        historicalGeography: {
          predecessor13Label: orig.district.predecessor13,
          predecessor13Districts: p.predecessor13Districts,
          census2001Code: p.census2001Code,
          census2011Code: p.census2011Code,
          splitComplexity: p.livestock.splitComplexity,
        },
        currentGeography: {
          gazetteMandals2022: p.gazetteMandals2022,
          lgdActiveMandals: p.lgdActiveMandals,
          lgdVillagesCount: p.lgdVillagesCount,
          geoAreaSqKmOfficial: p.geoAreaSqKm.value,
          centroidLngLat: p.centroidLngLat,
          post2025EvolutionNote: p.post2025EvolutionNote,
          villageBoundaryGeometryAvailable: false,
        },
      },
      officialEconomics2023_24: {
        gddpCr: toUnifiedMetric(p.gddp2023_24Cr, snapshotVersion, 'DISTRICTS_26_CURRENT'),
        perCapitaIncomeRs: toUnifiedMetric(p.perCapitaGdp2023_24Rs, snapshotVersion, 'DISTRICTS_26_CURRENT'),
        stateSharePct: toUnifiedMetric(p.stateSharePct, snapshotVersion, 'DISTRICTS_26_CURRENT'),
        impliedPopulationLakhs: toUnifiedMetric(p.impliedPopulationLakhs, snapshotVersion, 'DISTRICTS_26_CURRENT'),
        economicDensityCrPerSqKm: toUnifiedMetric(p.economicDensityCrPerSqKm, snapshotVersion, 'DISTRICTS_26_CURRENT'),
        gddpRank: p.gddpRank,
        pciRank: p.pciRank,
        pciGapVsStateAvgPct: p.pciGapVsStateAvgPct,
      },
      calibratedBaseline2024_25: {
        reportingPeriod: '2024–25 Calibrated Analytical Baseline',
        epistemicClass: 'MODEL_ESTIMATE',
        gddpCurrentCr: orig.district.gddpCurrentCr,
        perCapitaIncomeRs: orig.district.perCapitaIncomeRs,
        realGrowthPct: orig.district.realGrowthPct,
        deiScore: orig.deiScore,
        deiRank: orig.rank,
        devClass: orig.devClass,
        corridorTag: orig.district.corridorTag,
        note: 'Preserved verbatim from Chapters 1–5 analytical baseline; kept strictly separate from official FY 2023–24 DES observations.',
      },
      livestockStatus: {
        district26Actual2019: toUnifiedMetric(
          p.livestock.district26Actual2019,
          snapshotVersion,
          'DISTRICTS_26_CURRENT',
          '20th Livestock Census (2019) published on 13-district historical geography; 26-district split unavailable officially.'
        ),
        parent13EnvelopeTotalMax: p.livestock.parent13EnvelopeTotalMax,
        methodologyNote: p.livestock.methodologyNote,
      },
      fiscalStatus: {
        districtAuditedRevenueCr: toUnifiedMetric(
          p.fiscal.districtAuditedRevenueCr,
          snapshotVersion,
          'DISTRICTS_26_CURRENT',
          'District-wise audited CFMS revenue ledger not published in open machine-readable format.'
        ),
        districtAuditedCapexCr: toUnifiedMetric(
          p.fiscal.districtAuditedCapexCr,
          snapshotVersion,
          'DISTRICTS_26_CURRENT',
          'District-wise audited CFMS capex ledger not published in open machine-readable format.'
        ),
        stateContextNote: p.fiscal.stateContextNote,
      },
      investmentPriority: {
        epistemicClass: 'MODEL_ESTIMATE',
        isOfficialGovernmentRanking: false,
        priorityRank: inv.priorityRank,
        priorityIndex: inv.districtInvestmentPriorityIndex,
        riskAdjustedScore: inv.riskAdjustedScore,
        dataReliabilityScore: inv.dataReliabilityScore,
        priorityBand: inv.priorityBand,
        topRecommendedSectors: inv.topRecommendedSectors,
      },
      conditionalProjections: {
        epistemicClass: 'CONDITIONAL_PROJECTION',
        conservative2034RealCr: p.conditionalForecasts.conservative2034RealCr,
        baseline2034RealCr: p.conditionalForecasts.baseline2034RealCr,
        optimistic2034RealCr: p.conditionalForecasts.optimistic2034RealCr,
        conservative2047RealCr: p.conditionalForecasts.conservative2047RealCr,
        baseline2047RealCr: p.conditionalForecasts.baseline2047RealCr,
        optimistic2047RealCr: p.conditionalForecasts.optimistic2047RealCr,
        uncertaintyDisclosure: p.conditionalForecasts.uncertaintyDisclosure,
      },
    };
  });

  const unifiedById = new Map(unifiedRecords.map((r) => [r.identity.districtId, r]));

  function verifyAll13RawDatasets() {
    const manifestPath = path.resolve(
      workspaceRoot,
      'ch6/data/snapshots/v6.0.0-snapshot-manifest.json'
    );
    const manifestRaw = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
      snapshotVersion: string;
      datasets: Array<{
        datasetId: string;
        layer: string;
        relativePath: string;
        sha256: string;
        bytes: number;
      }>;
    };

    const rawEntries = manifestRaw.datasets.filter((d) => d.layer === 'raw');
    const records: RawChecksumVerificationRow[] = rawEntries.map((entry) => {
      const absPath = path.resolve(workspaceRoot, entry.relativePath);
      if (!absPath.startsWith(path.resolve(workspaceRoot) + path.sep)) {
        throw new Error(`Invalid manifest path outside workspace: ${entry.relativePath}`);
      }
      const buf = fs.readFileSync(absPath);
      const recomputedSha256 = crypto.createHash('sha256').update(buf).digest('hex');
      const verified = recomputedSha256 === entry.sha256 && buf.length === entry.bytes;
      return {
        datasetId: entry.datasetId,
        relativePath: entry.relativePath,
        expectedSha256: entry.sha256,
        recomputedSha256,
        expectedBytes: entry.bytes,
        actualBytes: buf.length,
        verified,
      };
    });

    const uniquePhysicalFiles = new Set(records.map((r) => r.relativePath)).size;

    return {
      snapshotVersion: manifestRaw.snapshotVersion,
      totalEntriesChecked: records.length,
      uniquePhysicalFiles,
      allVerified: records.every((r) => r.verified),
      records,
    };
  }

  return {
    workspaceRoot,
    store,
    verifyAll13RawDatasets,
    getUnifiedDistrictRecords(filters) {
      let list = unifiedRecords;
      if (filters?.region) {
        list = list.filter((r) => r.identity.region === filters.region);
      }
      if (filters?.search) {
        const q = filters.search.toLowerCase().trim();
        list = list.filter(
          (r) =>
            r.identity.districtName.toLowerCase().includes(q) ||
            r.identity.districtId.includes(q) ||
            r.identity.legacyCode.toLowerCase().includes(q) ||
            String(r.identity.lgdDistrictCode) === q
        );
      }
      return list;
    },
    getUnifiedDistrictById(districtId: string) {
      return unifiedById.get(districtId) ?? null;
    },
    getHistoricalLivestockSummary() {
      return livestock;
    },
    getStateFiscalSummary() {
      return {
        epistemicClass: 'OFFICIAL_OBSERVATION',
        stateFiscalHeadline: store.stateFiscalHeadline,
        stateRevenueHeads: store.stateRevenueHeads,
        stateSectoralAllocations: store.stateSectoralAllocations,
        fiscalSustainability: store.advancedIntelligence.fiscalSustainability,
        districtFiscalAvailability: {
          status: 'UNAVAILABLE_OFFICIAL_DATA',
          note: 'Official state budget actuals/estimates (PRS FY 2022–26) are verified at State level. Audited district-level CFMS revenue and capex disbursements remain UNAVAILABLE_OFFICIAL_DATA and are never fabricated.',
        },
      };
    },
    getDataQualityAndProvenanceRegistry() {
      return {
        snapshotVersion: store.manifest.snapshotVersion,
        generatedAt: store.manifest.generatedAt,
        overallQualityScore: store.manifest.overallQualityScore,
        allRawChecksumsValid: store.allRawChecksumsValid,
        rawChecksumAudit: store.rawChecksumAudit,
        officialSources: store.officialSources,
        qualityScorecards: store.qualityScorecards,
        moduleBindings: store.moduleBindings,
        sectoralDomains10: store.sectoralDomains10,
      };
    },
  };
}
