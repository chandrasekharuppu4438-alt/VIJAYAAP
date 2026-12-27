import { computeBufferSha256 } from './ingestionPipeline';
import type { UnifiedProvenanceClassification } from '../data/unified/canonicalTypes';

export type SourceIngestionStatus = 'ACTIVE_BASELINE' | 'PENDING_VALIDATION' | 'MISSING_EXTERNAL';

export interface OfficialDataSourceRecord {
  sourceId: string;
  sourceName: string;
  sourceUrl: string;
  ownerDepartment: string;
  updateFrequency: 'annual' | 'quarterly' | 'quinquennial' | 'statutory_gazette' | 'static_reference';
  observationPeriod: string;
  geographicCoverage: string;
  unitsAndIndicators: string[];
  provenanceClassification: UnifiedProvenanceClassification;
  ingestionStatus: SourceIngestionStatus;
  datasetVersion: string;
  lastCheckedUtc: string;
  limitations: string;
}

export const OFFICIAL_DATA_SOURCE_REGISTRY: OfficialDataSourceRecord[] = [
  {
    sourceId: 'SRC-AP-DES-GDDP',
    sourceName: 'Andhra Pradesh Directorate of Economics and Statistics (DES) — District Domestic Product',
    sourceUrl: 'https://des.ap.gov.in/',
    ownerDepartment: 'Directorate of Economics and Statistics, Govt. of AP',
    updateFrequency: 'annual',
    observationPeriod: '2024-25 (with 2019-24 back-casted series)',
    geographicCoverage: 'State & 26 Districts',
    unitsAndIndicators: ['INR Crore (GDDP/NDDP)', 'INR (Per-Capita Income)', '% (Sectoral Share)'],
    provenanceClassification: 'OFFICIAL_UNVERIFIED',
    ingestionStatus: 'PENDING_VALIDATION',
    datasetVersion: '2024-25-baseline-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: '2019–2024 annual district panel includes back-casted illustrative interpolation.',
  },
  {
    sourceId: 'SRC-AP-SOCIO-SURVEY',
    sourceName: 'Andhra Pradesh Socio-Economic Survey',
    sourceUrl: 'https://apfinance.gov.in/',
    ownerDepartment: 'Finance & Planning Department, Govt. of AP',
    updateFrequency: 'annual',
    observationPeriod: '2024-25',
    geographicCoverage: 'State & Macro Sectors',
    unitsAndIndicators: ['INR Crore (GSDP, Fiscal Deficit, Capex)', 'Lakhs (Population)'],
    provenanceClassification: 'OFFICIAL_UNVERIFIED',
    ingestionStatus: 'PENDING_VALIDATION',
    datasetVersion: '2024-25-baseline-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: 'District-level fiscal deficit and capex actuals remain unavailable.',
  },
  {
    sourceId: 'SRC-AP-BUDGET',
    sourceName: 'Andhra Pradesh Annual Budget Publications',
    sourceUrl: 'https://apfinance.gov.in/',
    ownerDepartment: 'Finance Department, Govt. of AP',
    updateFrequency: 'annual',
    observationPeriod: 'FY 2024-25 / FY 2025-26',
    geographicCoverage: 'State Level',
    unitsAndIndicators: ['INR Crore (Revenue Receipts, Capital Expenditure, GSDP Ratio)'],
    provenanceClassification: 'OFFICIAL_UNVERIFIED',
    ingestionStatus: 'PENDING_VALIDATION',
    datasetVersion: '2024-25-baseline-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: 'State-level fiscal aggregates only; no district budget disaggregation.',
  },
  {
    sourceId: 'SRC-RBI-DBIE',
    sourceName: 'RBI Database on Indian Economy (Handbook of Statistics on Indian States)',
    sourceUrl: 'https://dbie.rbi.org.in/',
    ownerDepartment: 'Reserve Bank of India',
    updateFrequency: 'annual',
    observationPeriod: '2019-20 to 2024-25',
    geographicCoverage: 'State Level (Andhra Pradesh)',
    unitsAndIndicators: ['INR Crore (GSDP Current/Constant)', '% (Deflator / Inflation)'],
    provenanceClassification: 'OFFICIAL_VERIFIED',
    ingestionStatus: 'ACTIVE_BASELINE',
    datasetVersion: '2024-25-baseline-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: 'Covers state-level macro aggregates; district GDDP published separately by AP DES.',
  },
  {
    sourceId: 'SRC-MOSPI-NAS',
    sourceName: 'MoSPI National Accounts & State GVA Series',
    sourceUrl: 'https://www.mospi.gov.in/',
    ownerDepartment: 'Ministry of Statistics and Programme Implementation',
    updateFrequency: 'annual',
    observationPeriod: '2011-12 Base / 2024-25',
    geographicCoverage: 'State Level',
    unitsAndIndicators: ['INR Crore (GVA by Sector)', 'INR (Per-Capita NSDP)'],
    provenanceClassification: 'OFFICIAL_VERIFIED',
    ingestionStatus: 'ACTIVE_BASELINE',
    datasetVersion: '2024-25-baseline-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: 'State-level benchmark only.',
  },
  {
    sourceId: 'SRC-DAHD-LIVESTOCK-20',
    sourceName: '20th Livestock Census (DAHD)',
    sourceUrl: 'https://dahd.nic.in/',
    ownerDepartment: 'Department of Animal Husbandry and Dairying',
    updateFrequency: 'quinquennial',
    observationPeriod: '2019',
    geographicCoverage: 'State & 13 Historical Predecessor Districts',
    unitsAndIndicators: ['Headcount (Cattle: 4,600,087; Buffaloes: 6,219,499; Combined: 10,819,586; Sheep: 17,626,971; Goats: 5,522,133)'],
    provenanceClassification: 'OFFICIAL_VERIFIED',
    ingestionStatus: 'ACTIVE_BASELINE',
    datasetVersion: 'livestock-2019-13dist-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: '26-district disaggregation is MISSING; 13-to-26 crosswalk remains pending official allocation.',
  },
  {
    sourceId: 'SRC-AP-GAZETTE-2022',
    sourceName: 'AP District Reorganisation Gazette Notifications (G.O.Ms.No. 165–192)',
    sourceUrl: 'https://ap.gov.in/',
    ownerDepartment: 'Revenue Department, Govt. of AP',
    updateFrequency: 'statutory_gazette',
    observationPeriod: 'April 2022',
    geographicCoverage: '26 Districts, 679 Official Mandals Benchmark',
    unitsAndIndicators: ['Count (26 Districts, 679 Mandals)'],
    provenanceClassification: 'OFFICIAL_VERIFIED',
    ingestionStatus: 'PENDING_VALIDATION',
    datasetVersion: 'ap-admin-2022-v1',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: '680 vs 679 mandal discrepancy documented; full 679-mandal master list & polygons remain MISSING.',
  },
  {
    sourceId: 'SRC-SOI-APSAC-GIS',
    sourceName: 'Survey of India & APSAC Administrative Boundaries',
    sourceUrl: 'https://apsac.ap.gov.in/',
    ownerDepartment: 'Survey of India / Andhra Pradesh Space Applications Centre',
    updateFrequency: 'static_reference',
    observationPeriod: '2022–2025',
    geographicCoverage: '26 Districts & 679 Mandals',
    unitsAndIndicators: ['GeoJSON Polygon/MultiPolygon (EPSG:4326)'],
    provenanceClassification: 'MISSING',
    ingestionStatus: 'MISSING_EXTERNAL',
    datasetVersion: 'pending-official-boundaries',
    lastCheckedUtc: '2026-12-27T00:00:00Z',
    limitations: 'Authoritative district & mandal polygons unavailable offline; UI uses explicitly labeled illustrative geometry.',
  },
];

export interface IngestionAuditEntry {
  runId: string;
  sourceId: string;
  status: 'accepted' | 'duplicate_skipped' | 'failed';
  sha256: string | null;
  datasetVersion: string;
  executedAtUtc: string;
  durationMs: number;
  attempts: number;
  error?: string;
}

export class LiveIngestionOrchestrator {
  private datasetVersion: string;
  private lastSuccessfulUpdateUtc: string | null = null;
  private seenHashes = new Set<string>();
  private auditLog: IngestionAuditEntry[] = [];
  private invalidationCallbacks: Array<(newVersion: string) => void> = [];

  constructor(initialVersion = '2024-25-baseline-v1') {
    this.datasetVersion = initialVersion;
  }

  onDatasetUpdated(cb: (newVersion: string) => void): void {
    this.invalidationCallbacks.push(cb);
  }

  getStatus() {
    return {
      datasetVersion: this.datasetVersion,
      lastSuccessfulUpdateUtc: this.lastSuccessfulUpdateUtc,
      trackedChecksums: this.seenHashes.size,
      totalRuns: this.auditLog.length,
      failedRuns: this.auditLog.filter((e) => e.status === 'failed').length,
      auditLog: this.auditLog.slice(-25),
    };
  }

  hasContentChanged(payload: Buffer | string): { changed: boolean; sha256: string } {
    const sha256 = computeBufferSha256(payload);
    return { changed: !this.seenHashes.has(sha256), sha256 };
  }

  async executeWithRetry<T>(
    sourceId: string,
    payload: Buffer | string,
    worker: () => Promise<T>,
    options: { maxAttempts?: number; timeoutMs?: number; nextVersion?: string } = {}
  ): Promise<{ status: 'accepted' | 'duplicate_skipped' | 'failed'; sha256: string; datasetVersion: string; attempts: number; result?: T; error?: string }> {
    const maxAttempts = Math.max(1, Math.min(options.maxAttempts ?? 3, 5));
    const timeoutMs = Math.max(50, Math.min(options.timeoutMs ?? 5000, 30000));
    const { changed, sha256 } = this.hasContentChanged(payload);
    const start = performance.now();

    if (!changed) {
      const entry: IngestionAuditEntry = {
        runId: `ING-${Date.now().toString(36)}`,
        sourceId,
        status: 'duplicate_skipped',
        sha256,
        datasetVersion: this.datasetVersion,
        executedAtUtc: new Date().toISOString(),
        durationMs: Number((performance.now() - start).toFixed(2)),
        attempts: 0,
      };
      this.auditLog.push(entry);
      return { status: 'duplicate_skipped', sha256, datasetVersion: this.datasetVersion, attempts: 0 };
    }

    let lastError = 'Unknown ingestion failure';
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await Promise.race([
          worker(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Ingestion timeout after ${timeoutMs}ms`)), timeoutMs)
          ),
        ]);

        this.seenHashes.add(sha256);
        this.datasetVersion = options.nextVersion ?? `${this.datasetVersion.split('-r')[0]}-r${this.seenHashes.size}`;
        this.lastSuccessfulUpdateUtc = new Date().toISOString();

        for (const cb of this.invalidationCallbacks) {
          cb(this.datasetVersion);
        }

        this.auditLog.push({
          runId: `ING-${Date.now().toString(36)}`,
          sourceId,
          status: 'accepted',
          sha256,
          datasetVersion: this.datasetVersion,
          executedAtUtc: this.lastSuccessfulUpdateUtc,
          durationMs: Number((performance.now() - start).toFixed(2)),
          attempts: attempt,
        });

        return {
          status: 'accepted',
          sha256,
          datasetVersion: this.datasetVersion,
          attempts: attempt,
          result,
        };
      } catch (err) {
        lastError = err instanceof Error ? err.message : String(err);
      }
    }

    this.auditLog.push({
      runId: `ING-${Date.now().toString(36)}`,
      sourceId,
      status: 'failed',
      sha256,
      datasetVersion: this.datasetVersion,
      executedAtUtc: new Date().toISOString(),
      durationMs: Number((performance.now() - start).toFixed(2)),
      attempts: maxAttempts,
      error: lastError,
    });

    return {
      status: 'failed',
      sha256,
      datasetVersion: this.datasetVersion,
      attempts: maxAttempts,
      error: lastError,
    };
  }
}

export const defaultLiveIngestionOrchestrator = new LiveIngestionOrchestrator();
