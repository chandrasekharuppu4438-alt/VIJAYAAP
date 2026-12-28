import React, { useEffect, useMemo, useState } from 'react';
import { authFetch } from '../lib/authFetch';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Play,
  RefreshCw,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { ComputedDistrictAnalytics, RegionName } from '../types/economic';
import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import { formatInr, formatInrCrore } from '../utils/analytics';
import {
  buildOfficialDistrictCsvTemplate,
  parseAndValidateOfficialDistrictCsv,
  type DatasetImportValidationReport,
} from '../utils/datasetImporter';
import {
  optimizeStateCapitalAllocation,
  type AllocationStrategy,
} from '../utils/budgetOptimizer';
import {
  runMacroShockStressTest,
  SHOCK_PRESETS,
  type ShockPresetId,
} from '../utils/stressTestEngine';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  computeSha256Hex,
  createDatasetManifest,
  publishDistrictOverride,
} from '../services/firestoreService';
import { EnterpriseBiWorkbench } from './bi/EnterpriseBiWorkbench';

interface EnterpriseBiExportModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

type StudioTab = 'exports' | 'powerbi' | 'batch' | 'importer';
type BiTableKey =
  | 'dim_district'
  | 'fact_district_economy'
  | 'fact_livestock_13'
  | 'bridge_crosswalk'
  | 'dim_policy';

interface SemanticModelResponse {
  schemaVersion: string;
  generatedAtUtc: string;
  datasetSha256: string;
  tables: Record<BiTableKey, Array<Record<string, string | number>>>;
  relationships: Array<{
    fromTable: string;
    fromColumn: string;
    toTable: string;
    toColumn: string;
    cardinality: string;
  }>;
}

interface LiveBatchJob {
  id: string;
  type: 'monte-carlo-batch' | 'ml-retrain' | 'bi-refresh';
  label: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  progressPct: number;
  stage: string;
  createdAt: string;
  updatedAt: string;
  durationMs?: number;
  summary?: string;
  result?: Record<string, unknown>;
  error?: string;
}

const BI_TABLE_LABELS: Array<{ key: BiTableKey; label: string; desc: string }> = [
  { key: 'fact_district_economy', label: 'Fact_District_Economy', desc: '26 districts · GDDP, NDDP, PCI, DEI & Risk' },
  { key: 'dim_district', label: 'Dim_District', desc: '26 districts · Regions, HQs, Corridors & Tiers' },
  { key: 'fact_livestock_13', label: 'Fact_Livestock_13', desc: '13 original districts · 2007 vs 2019 Census' },
  { key: 'bridge_crosswalk', label: 'Bridge_Crosswalk', desc: '13-to-26 April 2022 reorganisation mapping' },
  { key: 'dim_policy', label: 'Dim_Policy', desc: '6 AP Government policy frameworks' },
];

export const EnterpriseBiExportModule: React.FC<EnterpriseBiExportModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const { user, isAdmin, refreshOverrides } = useFirebase();
  const [activeTab, setActiveTab] = useState<StudioTab>('exports');

  // Official CSV Dataset Importer state
  const [importFilename, setImportFilename] = useState<string | null>(null);
  const [importSha256, setImportSha256] = useState<string | null>(null);
  const [importReport, setImportReport] = useState<DatasetImportValidationReport | null>(null);
  const [importSourceUrl, setImportSourceUrl] = useState<string>('https://des.ap.gov.in');
  const [importBusy, setImportBusy] = useState(false);
  const [importStatusMsg, setImportStatusMsg] = useState<string | null>(null);
  const [importErrorMsg, setImportErrorMsg] = useState<string | null>(null);

  // PDF & XLSX Builder state
  const [includeForecast, setIncludeForecast] = useState(true);
  const [includePolicies, setIncludePolicies] = useState(true);
  const [forecastHorizon, setForecastHorizon] = useState(5);
  const [xlsxRegion, setXlsxRegion] = useState<'All' | RegionName>('All');
  const [dossierBudgetCr, setDossierBudgetCr] = useState<number>(25_000);
  const [dossierStrategy, setDossierStrategy] = useState<AllocationStrategy>('balanced_pareto');
  const [dossierShock, setDossierShock] = useState<ShockPresetId>('bay_cyclone');
  const [dossierIncludeSpotlight, setDossierIncludeSpotlight] = useState<boolean>(true);
  const [exportBusy, setExportBusy] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [lastDownloadReceipt, setLastDownloadReceipt] = useState<{
    filename: string;
    sha256: string;
    timestamp: string;
  } | null>(null);

  // Power BI Semantic Model state
  const [semanticModel, setSemanticModel] = useState<SemanticModelResponse | null>(null);
  const [loadingBi, setLoadingBi] = useState(false);
  const [biError, setBiError] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<BiTableKey>('fact_district_economy');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Batch Compute Worker state
  const [mcSectorId, setMcSectorId] = useState<string>(INVESTMENT_SECTORS[1]?.id ?? 'manufacturing');
  const [mcIterations, setMcIterations] = useState<number>(5000);
  const [mlClusters, setMlClusters] = useState<number>(4);
  const [mlFolds, setMlFolds] = useState<number>(4);
  const [jobs, setJobs] = useState<LiveBatchJob[]>([]);
  const [submittingJob, setSubmittingJob] = useState<string | null>(null);
  const [jobError, setJobError] = useState<string | null>(null);
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const regionScopedCount = useMemo(
    () =>
      xlsxRegion === 'All'
        ? analytics.length
        : analytics.filter((a) => a.district.region === xlsxRegion).length,
    [analytics, xlsxRegion]
  );

  const dossierPreview = useMemo(() => {
    const opt = optimizeStateCapitalAllocation(analytics, {
      totalBudgetCr: dossierBudgetCr,
      strategy: dossierStrategy,
      equityWeight: 0.45,
    });
    const stress = runMacroShockStressTest(analytics, {
      preset: dossierShock,
      spatialContagionRho: 0.28,
    });
    return { opt, stress };
  }, [analytics, dossierBudgetCr, dossierStrategy, dossierShock]);

  const loadSemanticModel = async () => {
    setLoadingBi(true);
    setBiError(null);
    try {
      const res = await fetch('/api/v1/bi/semantic-model');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as SemanticModelResponse;
      setSemanticModel(json);
    } catch (err: unknown) {
      setBiError(err instanceof Error ? err.message : 'Unable to fetch Power BI semantic model.');
    } finally {
      setLoadingBi(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'powerbi' && !semanticModel && !loadingBi) {
      void loadSemanticModel();
    }
  }, [activeTab, semanticModel, loadingBi]);

  // Connect to server-authoritative SSE event stream when Batch Compute Studio is open
  useEffect(() => {
    if (activeTab !== 'batch') return;
    const es = new EventSource('/api/v1/events/stream');

    const handleSnapshot = (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as { jobs?: LiveBatchJob[] };
        if (Array.isArray(parsed.jobs)) {
          setJobs(parsed.jobs.slice(0, 16));
        }
      } catch {
        // ignore malformed event
      }
    };

    const handleJobUpdate = (evt: MessageEvent<string>) => {
      try {
        const parsed = JSON.parse(evt.data) as { job?: LiveBatchJob };
        const incoming = parsed.job;
        if (!incoming) return;
        setJobs((prev) => {
          const exists = prev.some((j) => j.id === incoming.id);
          if (exists) {
            return prev.map((j) => (j.id === incoming.id ? incoming : j));
          }
          return [incoming, ...prev].slice(0, 16);
        });
      } catch {
        // ignore malformed event
      }
    };

    es.addEventListener('snapshot', handleSnapshot as EventListener);
    es.addEventListener('job', handleJobUpdate as EventListener);

    return () => {
      es.removeEventListener('snapshot', handleSnapshot as EventListener);
      es.removeEventListener('job', handleJobUpdate as EventListener);
      es.close();
    };
  }, [activeTab]);

  const copyText = (id: string, value: string) => {
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const downloadFromApi = async (endpoint: string, filename: string, key: string) => {
    setExportBusy(key);
    setExportError(null);
    try {
      const resp = await authFetch(endpoint);
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errBody?.error || `Export failed (HTTP ${resp.status})`);
      }
      const shaHeader = resp.headers.get('x-content-sha256') || resp.headers.get('x-dataset-sha256') || '';
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      if (shaHeader) {
        setLastDownloadReceipt({
          filename,
          sha256: shaHeader,
          timestamp: new Date().toLocaleTimeString(),
        });
      }
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Unable to generate download.');
    } finally {
      setExportBusy(null);
    }
  };

  const downloadCabinetDossier = async () => {
    setExportBusy('dossier');
    setExportError(null);
    try {
      const resp = await authFetch('/api/v1/export/cabinet-dossier.pdf', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          totalBudgetCr: dossierBudgetCr,
          allocationStrategy: dossierStrategy,
          equityWeight: 0.45,
          shockPreset: dossierShock,
          spatialContagionRho: 0.28,
          spotlightDistrictId: selected.district.id,
          includeSpotlightPage: dossierIncludeSpotlight,
        }),
      });
      if (!resp.ok) {
        const errBody = (await resp.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errBody?.error || `Dossier export failed (HTTP ${resp.status})`);
      }
      const shaHeader = resp.headers.get('x-content-sha256') || '';
      const filename = `vijayaap-cabinet-dossier-${dossierStrategy}-${dossierShock}.pdf`;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);

      if (shaHeader) {
        setLastDownloadReceipt({
          filename,
          sha256: shaHeader,
          timestamp: new Date().toLocaleTimeString(),
        });
      }
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Unable to generate Statewide Cabinet Dossier.');
    } finally {
      setExportBusy(null);
    }
  };

  const submitBatchJob = async (
    type: 'monte-carlo-batch' | 'ml-retrain' | 'bi-refresh'
  ) => {
    setSubmittingJob(type);
    setJobError(null);
    try {
      const body =
        type === 'monte-carlo-batch'
          ? {
              type,
              districtId: selected.district.id,
              sectorId: mcSectorId,
              iterations: mcIterations,
              seed: 2026,
            }
          : type === 'ml-retrain'
          ? { type, kClusters: mlClusters, cvFolds: mlFolds, seed: 2026 }
          : { type };

      const resp = await authFetch('/api/v1/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const payload = (await resp.json().catch(() => ({}))) as { error?: string; job?: LiveBatchJob };
      if (!resp.ok) {
        throw new Error(payload.error || `Failed to submit job (HTTP ${resp.status})`);
      }
      if (payload.job) {
        const created = payload.job;
        setJobs((prev) => (prev.some((j) => j.id === created.id) ? prev : [created, ...prev].slice(0, 16)));
        setExpandedJobId(created.id);
      }
    } catch (err: unknown) {
      setJobError(err instanceof Error ? err.message : 'Unable to submit compute job.');
    } finally {
      setSubmittingJob(null);
    }
  };

  const handleDownloadCsvTemplate = () => {
    const csv = buildOfficialDistrictCsvTemplate(analytics.map((a) => a.district));
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'vijayaap-des-official-26-district-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadOfficialCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportErrorMsg(null);
    setImportStatusMsg(null);

    if (file.size > 2 * 1024 * 1024) {
      setImportErrorMsg('Uploaded file exceeds the 2 MB maximum size limit.');
      return;
    }

    try {
      const text = await file.text();
      const sha = await computeSha256Hex(text);
      const report = parseAndValidateOfficialDistrictCsv(
        text,
        analytics.map((a) => a.district)
      );
      setImportFilename(file.name);
      setImportSha256(sha);
      setImportReport(report);
    } catch {
      setImportErrorMsg('Unable to read the uploaded CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePublishValidatedOverrides = async () => {
    if (!user || !isAdmin || !importReport || !importSha256 || importReport.validRows.length === 0) {
      return;
    }
    setImportBusy(true);
    setImportErrorMsg(null);
    setImportStatusMsg(null);

    try {
      await createDatasetManifest({
        ownerId: user.uid,
        datasetType: 'districts_26',
        sourceName: importFilename || 'Official DES 26-District Batch Import',
        publisher: 'AP Directorate of Economics & Statistics (Admin Verified)',
        referenceYear: importReport.validRows[0]?.referenceYear || '2024-25',
        sourceUrl: importSourceUrl.trim() || 'https://des.ap.gov.in',
        sha256: importSha256,
        recordCount: importReport.validRows.length,
        notes: `Bulk validated CSV import (${importReport.validRows.length} valid / ${importReport.invalidRows.length} rejected rows).`,
      });

      let publishedCount = 0;
      for (const row of importReport.validRows) {
        await publishDistrictOverride({
          districtId: row.districtId,
          gddpCurrentCr: row.gddpCurrentCr,
          nddpCurrentCr: row.nddpCurrentCr,
          perCapitaIncomeRs: row.perCapitaIncomeRs,
          populationLakhs: row.populationLakhs,
          mandals: row.mandals,
          agricultureSharePct: row.agricultureSharePct,
          industrySharePct: row.industrySharePct,
          servicesSharePct: row.servicesSharePct,
          sourceRef: row.sourceRef,
          referenceYear: row.referenceYear,
          isPublished: true,
          updatedBy: user.uid,
        });
        publishedCount += 1;
      }

      await refreshOverrides();
      setImportStatusMsg(
        `Published ${publishedCount} verified official district override(s) to Firestore (SHA-256 ${importSha256.slice(0, 14)}…). All workspaces are now live-hydrated.`
      );
    } catch (err: unknown) {
      setImportErrorMsg(err instanceof Error ? err.message : 'Unable to publish overrides to Firestore.');
    } finally {
      setImportBusy(false);
    }
  };

  const activeRows = semanticModel?.tables[selectedTable] ?? [];
  const previewColumns = activeRows.length > 0 ? Object.keys(activeRows[0]).slice(0, 8) : [];

  return (
    <div className="space-y-6">
      <EnterpriseBiWorkbench analytics={analytics} selectedDistrictId={selectedDistrictId} />
      {/* Header & Workspace Mode Switcher */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Enterprise BI, Document Exports &amp; Async Compute · Chapters 43–45 &amp; Production Delivery
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            BI Semantic Feeds, Executive Exports &amp; Batch Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg self-start lg:self-auto">
          {(
            [
              { id: 'exports', label: 'PDF & Excel Studio', icon: FileText },
              { id: 'powerbi', label: 'Power BI Star Schema', icon: BarChart3 },
              { id: 'batch', label: 'Async Batch Compute', icon: Layers },
              { id: 'importer', label: 'Official Data Importer', icon: Upload },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Formatted PDF & Multi-Sheet Excel Export Studio */}
      {activeTab === 'exports' && (
        <div className="space-y-6">
          {exportError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
              {exportError}
            </div>
          )}

          {lastDownloadReceipt && (
            <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
              <span>
                Exported <strong className="font-mono">{lastDownloadReceipt.filename}</strong> at{' '}
                {lastDownloadReceipt.timestamp}
              </span>
              <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                SHA-256: {lastDownloadReceipt.sha256.slice(0, 24)}…
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Formatted PDF District Executive Brief Builder */}
            <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    Formatted District Executive Brief (.pdf)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Server-rendered print-ready PDF with KPI tables, 6-dimension DEI bars, walk-forward ETS projections, and SHA-256 provenance footer.
                  </p>
                </div>
                <FileText className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Target District
                  </label>
                  <select
                    value={selected.district.id}
                    onChange={(e) => onSelectDistrict(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                  >
                    {analytics.map((a) => (
                      <option key={a.district.id} value={a.district.id}>
                        #{a.rank} · {a.district.name} ({a.district.region})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    ETS Forecast Horizon ({forecastHorizon} Years)
                  </label>
                  <input
                    type="range"
                    min={3}
                    max={10}
                    step={1}
                    disabled={!includeForecast}
                    value={forecastHorizon}
                    onChange={(e) => setForecastHorizon(Number(e.target.value))}
                    className="w-full accent-blue-700 cursor-pointer mt-2 disabled:opacity-40"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeForecast}
                    onChange={(e) => setIncludeForecast(e.target.checked)}
                    className="rounded border-slate-300 accent-blue-700"
                  />
                  Include Phase 4 ETS Walk-Forward Forecast Table
                </label>
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includePolicies}
                    onChange={(e) => setIncludePolicies(e.target.checked)}
                    className="rounded border-slate-300 accent-blue-700"
                  />
                  Include Applicable AP Government Policies
                </label>
              </div>

              {/* Live Document Preview Card */}
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                  <div>
                    <p className="font-mono text-[10px] uppercase text-blue-700 dark:text-blue-400">
                      PDF Brief Preview · {selected.district.code}
                    </p>
                    <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {selected.district.name} ({selected.district.region})
                    </p>
                  </div>
                  <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                    Rank #{selected.rank}/26 · DEI {selected.deiScore}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className="text-[11px] text-slate-500">GDDP (Current)</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatInrCrore(selected.district.gddpCurrentCr)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Per Capita</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatInr(selected.district.perCapitaIncomeRs)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Real Growth</p>
                    <p className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      +{selected.district.realGrowthPct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] text-slate-500">Composite Risk</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {selected.riskLevel} ({selected.compositeRiskScore})
                    </p>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Sections queued: Macroeconomic KPIs · 6-Dimension DEI Scorecard
                  {includeForecast ? ` · ${forecastHorizon}-Year ETS Walk-Forward Table` : ''}
                  {includePolicies ? ' · AP Policy Incentives' : ''} · SHA-256 Governance Footer.
                </p>
              </div>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() =>
                  downloadFromApi(
                    `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(
                      selected.district.id
                    )}&includeForecast=${includeForecast}&includePolicies=${includePolicies}&horizon=${forecastHorizon}`,
                    `ap-economic-brief-${selected.district.id}.pdf`,
                    'pdf'
                  )
                }
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
              >
                <Download className="w-4 h-4" />
                {exportBusy === 'pdf'
                  ? 'Rendering Formatted PDF...'
                  : `Download ${selected.district.name} Brief (.pdf)`}
              </button>
            </div>

            {/* 5-Sheet Styled Excel Workbook Builder */}
            <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    Enterprise Excel Workbook (.xlsx)
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Multi-sheet styled workbook with frozen headers, Star Schema facts, preserved 13-district livestock census, and governance metadata.
                  </p>
                </div>
                <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
              </div>

              <div className="text-xs space-y-2">
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  Macro-Region Filter ({regionScopedCount} districts in scope)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'] as const).map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setXlsxRegion(reg)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        xlsxRegion === reg
                          ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {reg === 'All' ? 'All 26 Districts' : reg}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 text-xs">
                <p className="font-semibold text-slate-700 dark:text-slate-300">Included Worksheets (5)</p>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  {[
                    ['1. Executive_Summary', 'Regional aggregates, weighted PCI, mean DEI'],
                    ['2. District_Metrics', `${regionScopedCount} districts with GVA shares & risk scores`],
                    ['3. PowerBI_Fact_Economy', '26-row normalized Star Schema fact table'],
                    ['4. Historical_Livestock_13', '13 original districts (2007 vs 2019)'],
                    ['5. Governance_Provenance', 'Data source registry & verification status'],
                  ].map(([sheet, detail]) => (
                    <div key={sheet} className="px-3 py-2 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-2">
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">{sheet}</span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 text-right">{detail}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={() =>
                  downloadFromApi(
                    `/api/v1/export/workbook.xlsx?region=${encodeURIComponent(xlsxRegion)}`,
                    `ap-economic-intelligence-${xlsxRegion.toLowerCase().replace(/\s+/g, '-')}.xlsx`,
                    'xlsx'
                  )
                }
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {exportBusy === 'xlsx' ? 'Generating Excel Workbook...' : 'Download 5-Sheet Workbook (.xlsx)'}
              </button>
            </div>
          </div>

          {/* Multi-Page Statewide Executive Cabinet Dossier Composer */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Statewide Executive Cabinet Dossier ({dossierIncludeSpotlight ? '4-Page' : '3-Page'} .pdf)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Combines all 26-district macro aggregates, Phase 8 KKT Capital Allocation Plan, Phase 9 Spatial Macro-Shock Stress Test, and an optional Spotlight District ETS Forecast &amp; Policy deep-dive into one SHA-256 stamped briefing PDF.
                </p>
              </div>
              <button
                type="button"
                disabled={exportBusy !== null}
                onClick={downloadCabinetDossier}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-sky-600 text-white hover:bg-slate-800 dark:hover:bg-sky-500 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" />
                {exportBusy === 'dossier' ? 'Composing Cabinet Dossier...' : 'Download Cabinet Dossier (.pdf)'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  CAPEX Envelope ({formatInrCrore(dossierBudgetCr)})
                </label>
                <input
                  type="range"
                  min={5000}
                  max={100000}
                  step={5000}
                  value={dossierBudgetCr}
                  onChange={(e) => setDossierBudgetCr(Number(e.target.value))}
                  className="w-full accent-sky-600 mt-1.5"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Capital Allocation Strategy
                </label>
                <select
                  value={dossierStrategy}
                  onChange={(e) => setDossierStrategy(e.target.value as AllocationStrategy)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  <option value="balanced_pareto">Balanced Pareto (λ = 45%)</option>
                  <option value="growth_frontier">Growth Frontier (Max GDDP)</option>
                  <option value="regional_convergence">Regional Convergence (Gini Focus)</option>
                  <option value="corridor_catalyst">Corridor Catalyst (VCIC/CBIC/Ports)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Stress Scenario Included
                </label>
                <select
                  value={dossierShock}
                  onChange={(e) => setDossierShock(e.target.value as ShockPresetId)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                >
                  {SHOCK_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end">
                <label className="inline-flex items-center gap-2 text-slate-700 dark:text-slate-300 cursor-pointer py-2">
                  <input
                    type="checkbox"
                    checked={dossierIncludeSpotlight}
                    onChange={(e) => setDossierIncludeSpotlight(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600"
                  />
                  <span>Include Page 4: {selected.district.name} Spotlight</span>
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div>
                <p className="text-slate-500 dark:text-slate-400">Plan 5-Yr ΔGDDP &amp; BCR</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                  +{formatInrCrore(dossierPreview.opt.totalIncrementalGddpCr)} · {dossierPreview.opt.portfolioBcr.toFixed(2)}x
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">PCI Gini Compression</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {dossierPreview.opt.postAllocationPciGini.toFixed(4)} ({dossierPreview.opt.giniReductionBps >= 0 ? '-' : '+'}{Math.abs(dossierPreview.opt.giniReductionBps)} bps)
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Stress GDDP at Risk</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                  {formatInrCrore(dossierPreview.stress.totalGddpAtRiskCr)} (-{dossierPreview.stress.stateGddpLossPct.toFixed(2)}%)
                </p>
              </div>
              <div>
                <p className="text-slate-500 dark:text-slate-400">Est. Stabilization Relief</p>
                <p className="mt-0.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                  {formatInrCrore(dossierPreview.stress.totalReliefPackageCr)} · {dossierPreview.stress.avgRecoveryMonths.toFixed(1)} mo
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Power BI Star Schema & Live Feed Explorer */}
      {activeTab === 'powerbi' && (
        <div className="space-y-6">
          {biError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
              {biError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Semantic Model Version</p>
              <p className="mt-1.5 text-lg font-bold font-mono text-slate-900 dark:text-slate-50">
                {semanticModel?.schemaVersion ?? '2026.6.0-star'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                5 zero-SQL tables · 2 verified Star Schema joins
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs text-slate-500 dark:text-slate-400">Dataset SHA-256 Fingerprint</p>
              <p className="mt-1.5 text-sm font-bold font-mono text-slate-900 dark:text-slate-50 break-all">
                {semanticModel ? `${semanticModel.datasetSha256.slice(0, 28)}…` : 'Loading...'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Verified on every JSON &amp; CSV API response header
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-3">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Power BI Desktop Connector</p>
                <p className="mt-1 text-xs text-slate-700 dark:text-slate-300">
                  Paste directly into Power BI Desktop → Get Data → Blank Query → Advanced Editor.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={exportBusy !== null}
                  onClick={() =>
                    downloadFromApi(
                      '/api/v1/bi/powerbi-template.m',
                      'vijayaap-powerbi-connector.m',
                      'm-script'
                    )
                  }
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Power Query (.m)
                </button>
                <button
                  type="button"
                  onClick={() => void loadSemanticModel()}
                  disabled={loadingBi}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  title="Reload semantic model"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingBi ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          </div>

          {/* Star Schema Table Switcher & Live Preview Grid */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {BI_TABLE_LABELS.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setSelectedTable(t.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      selectedTable === t.key
                        ? 'border-blue-700 bg-blue-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    copyText(
                      `url-${selectedTable}`,
                      `${window.location.origin}/api/v1/bi/tables/${selectedTable}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  {copiedId === `url-${selectedTable}` ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  Copy JSON Feed URL
                </button>
                <button
                  type="button"
                  disabled={exportBusy !== null}
                  onClick={() =>
                    downloadFromApi(
                      `/api/v1/bi/tables/${selectedTable}?format=csv`,
                      `ap-bi-${selectedTable}.csv`,
                      `csv-${selectedTable}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  CSV
                </button>
              </div>
            </div>

            <div className="px-5 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-2">
              <span>
                {BI_TABLE_LABELS.find((t) => t.key === selectedTable)?.desc} · Showing{' '}
                {Math.min(10, activeRows.length)} of {activeRows.length} rows
              </span>
              <span className="font-mono text-[11px]">/api/v1/bi/tables/{selectedTable}</span>
            </div>

            <div className="overflow-x-auto">
              {loadingBi && !semanticModel ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Loading live Star Schema rows...
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 text-slate-600 dark:text-slate-400 font-semibold">
                      {previewColumns.map((col) => (
                        <th key={col} className="py-2.5 px-3 font-mono text-[11px] whitespace-nowrap">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                    {activeRows.slice(0, 10).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        {previewColumns.map((col) => (
                          <td
                            key={col}
                            className="py-2 px-3 font-mono tabular-nums text-[11px] text-slate-700 dark:text-slate-300 whitespace-nowrap max-w-[220px] truncate"
                          >
                            {String(row[col] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {semanticModel && semanticModel.relationships.length > 0 && (
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 text-xs">
                <p className="font-semibold text-slate-700 dark:text-slate-300 mb-2 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                  Verified Star Schema Relationships
                </p>
                <div className="flex flex-wrap gap-2">
                  {semanticModel.relationships.map((rel, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono text-[11px] text-slate-700 dark:text-slate-300"
                    >
                      {rel.fromTable}.{rel.fromColumn} → {rel.toTable}.{rel.toColumn} ({rel.cardinality})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Configurable Async Batch Compute Studio (Live SSE) */}
      {activeTab === 'batch' && (
        <div className="space-y-6">
          {jobError && (
            <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
              {jobError}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Worker 1: Monte Carlo Batch */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    1. High-Volume Monte Carlo Batch
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Chunked server-side stochastic DCF simulation across up to 10,000 correlated macro trials.
                  </p>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    District
                  </label>
                  <select
                    value={selected.district.id}
                    onChange={(e) => onSelectDistrict(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {analytics.map((a) => (
                      <option key={a.district.id} value={a.district.id}>
                        {a.district.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Investment Sector
                  </label>
                  <select
                    value={mcSectorId}
                    onChange={(e) => setMcSectorId(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  >
                    {INVESTMENT_SECTORS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Trials</span>
                    <span className="font-mono font-semibold">{mcIterations.toLocaleString('en-IN')}</span>
                  </div>
                  <input
                    type="range"
                    min={1000}
                    max={10000}
                    step={1000}
                    value={mcIterations}
                    onChange={(e) => setMcIterations(Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={submittingJob !== null}
                onClick={() => submitBatchJob('monte-carlo-batch')}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                {submittingJob === 'monte-carlo-batch' ? 'Submitting...' : 'Launch Monte Carlo Batch'}
              </button>
            </div>

            {/* Worker 2: Phase 4 ML Retrain */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    2. Phase 4 ML Pipeline Retrain
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Re-runs Jacobi PCA + K-Means++, Stratified K-Fold RF/GBDT, Permutation SHAP, Isolation Forest, and Spatial GCN.
                  </p>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">K-Means++ Clusters (k)</span>
                    <span className="font-mono font-semibold">{mlClusters}</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={6}
                    step={1}
                    value={mlClusters}
                    onChange={(e) => setMlClusters(Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Stratified CV Folds</span>
                    <span className="font-mono font-semibold">{mlFolds}-Fold</span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={5}
                    step={1}
                    value={mlFolds}
                    onChange={(e) => setMlFolds(Number(e.target.value))}
                    className="w-full accent-blue-700"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={submittingJob !== null}
                onClick={() => submitBatchJob('ml-retrain')}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                {submittingJob === 'ml-retrain' ? 'Submitting...' : 'Launch Full ML Retrain'}
              </button>
            </div>

            {/* Worker 3: Power BI Star Schema Snapshot */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3 text-xs">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    3. Power BI Star Schema Snapshot
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 mt-0.5">
                    Compiles all 5 dimensional and fact tables and seals a fresh SHA-256 checksum for Power BI Desktop verification.
                  </p>
                </div>

                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 font-mono text-[11px] text-slate-600 dark:text-slate-400 space-y-1">
                  <p>• Dim_District (26 rows)</p>
                  <p>• Fact_District_Economy (26 rows)</p>
                  <p>• Fact_Livestock_13 (13 rows)</p>
                  <p>• Bridge_Crosswalk (13 rows)</p>
                  <p>• Dim_Policy (6 rows)</p>
                </div>
              </div>

              <button
                type="button"
                disabled={submittingJob !== null}
                onClick={() => submitBatchJob('bi-refresh')}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                {submittingJob === 'bi-refresh' ? 'Submitting...' : 'Refresh Power BI Snapshot'}
              </button>
            </div>
          </div>

          {/* Live Server-Broadcast Job Results */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Live Compute Job Stream ({jobs.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Server-authoritative progress and completed analytical results streamed over SSE.
                </p>
              </div>
            </div>

            {jobs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-4">
                No batch compute jobs have been submitted yet. Configure any worker above and launch a run to inspect live progress and results.
              </p>
            ) : (
              <div className="space-y-3">
                {jobs.map((job) => {
                  const isExpanded = expandedJobId === job.id;
                  return (
                    <div
                      key={job.id}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900 dark:text-slate-100">{job.label}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                            {job.id}
                            {typeof job.durationMs === 'number' ? ` · ${job.durationMs} ms` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span
                            className={`font-mono text-[11px] uppercase font-semibold ${
                              job.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : job.status === 'failed'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-blue-700 dark:text-blue-400'
                            }`}
                          >
                            {job.status} · {job.progressPct}%
                          </span>
                          {job.result && (
                            <button
                              type="button"
                              onClick={() => setExpandedJobId(isExpanded ? null : job.id)}
                              className="text-blue-700 dark:text-blue-400 hover:underline font-medium"
                            >
                              {isExpanded ? 'Hide Details' : 'Inspect Result'}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            job.status === 'failed'
                              ? 'bg-red-600'
                              : job.status === 'completed'
                              ? 'bg-emerald-600'
                              : 'bg-blue-700'
                          }`}
                          style={{ width: `${job.progressPct}%` }}
                        />
                      </div>

                      <p className="text-slate-700 dark:text-slate-300">
                        {job.summary || job.error || job.stage}
                      </p>

                      {isExpanded && job.result && (
                        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                          {Object.entries(job.result).map(([k, v]) => (
                            <div
                              key={k}
                              className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                            >
                              <p className="text-[10px] font-mono text-slate-500 truncate">{k}</p>
                              <p className="text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Official DES 26-District CSV Importer & Bulk Firestore Override Publisher */}
      {activeTab === 'importer' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Official DES Dataset Importer &amp; Verified Override Publisher
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Download the canonical 26-district CSV template, upload official Directorate of Economics &amp; Statistics (DES) updates, inspect row-level validation diffs, and publish verified overrides directly into Firebase Firestore.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download 26-District Template (.csv)
                </button>
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-700 text-white hover:bg-blue-800 cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Official CSV
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleUploadOfficialCsv}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {importErrorMsg && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-4 py-2.5 text-xs text-red-800 dark:text-red-200">
                {importErrorMsg}
              </div>
            )}

            {importStatusMsg && (
              <div className="rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{importStatusMsg}</span>
              </div>
            )}

            {!importReport ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-950/50 p-6 text-xs text-slate-600 dark:text-slate-400 space-y-2">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Validation Rules Enforced Before Firestore Publication
                </p>
                <ul className="list-disc pl-5 space-y-1">
                  <li>District identifiers must match the canonical 26 Andhra Pradesh districts (no duplicate rows).</li>
                  <li>GDDP must be positive (₹1–2,000,000 Cr) and NDDP must not exceed GDDP.</li>
                  <li>Sectoral GVA shares (Agriculture + Industry + Services) must sum between 99.0% and 101.0%.</li>
                  <li>File contents are cryptographically hashed via Web Crypto SHA-256 and recorded in Firestore provenance manifests.</li>
                </ul>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Summary Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500">Uploaded File</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate mt-0.5">
                      {importFilename}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500">Valid Rows</p>
                    <p className="font-mono font-bold text-emerald-700 dark:text-emerald-400 text-base mt-0.5">
                      {importReport.validRows.length} / {importReport.totalDataRows}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500">Rejected Rows</p>
                    <p className="font-mono font-bold text-amber-700 dark:text-amber-400 text-base mt-0.5">
                      {importReport.invalidRows.length}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-slate-500">SHA-256 Checksum</p>
                    <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                      {importSha256?.slice(0, 18)}…
                    </p>
                  </div>
                </div>

                {importReport.fileErrors.length > 0 && (
                  <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-800 dark:text-red-200 space-y-1">
                    {importReport.fileErrors.map((err, i) => (
                      <p key={i} className="flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        {err}
                      </p>
                    ))}
                  </div>
                )}

                {importReport.invalidRows.length > 0 && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs space-y-1.5">
                    <p className="font-semibold text-amber-900 dark:text-amber-200">
                      Rows Flagged During Schema Validation ({importReport.invalidRows.length})
                    </p>
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {importReport.invalidRows.map((inv) => (
                        <p key={inv.rowNumber} className="text-amber-800 dark:text-amber-300 font-mono text-[11px]">
                          Row {inv.rowNumber} ({inv.rawDistrict}): {inv.errors.join(' ')}
                        </p>
                      ))}
                    </div>
                  </div>
                )}

                {importReport.validRows.length > 0 && (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pt-1">
                      <div className="flex-1 max-w-md text-xs">
                        <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                          Official Publication Source URL
                        </label>
                        <input
                          type="url"
                          value={importSourceUrl}
                          onChange={(e) => setImportSourceUrl(e.target.value)}
                          placeholder="https://des.ap.gov.in/..."
                          className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {isAdmin ? (
                        <button
                          type="button"
                          disabled={importBusy}
                          onClick={handlePublishValidatedOverrides}
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 disabled:opacity-60 transition-colors shrink-0"
                        >
                          <ShieldCheck className="w-4 h-4" />
                          {importBusy
                            ? 'Publishing to Firestore...'
                            : `Publish ${importReport.validRows.length} Verified Overrides`}
                        </button>
                      ) : (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Sign in with an Admin account to publish validated overrides to Firestore (dry-run validation active).
                        </p>
                      )}
                    </div>

                    <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-600 dark:text-slate-400 font-semibold">
                            <th className="py-2.5 px-3">District</th>
                            <th className="py-2.5 px-3 text-right">GDDP Curr. (Cr)</th>
                            <th className="py-2.5 px-3 text-right">Δ GDDP</th>
                            <th className="py-2.5 px-3 text-right">Per Capita (₹)</th>
                            <th className="py-2.5 px-3 text-right">Δ PCI</th>
                            <th className="py-2.5 px-3 text-right">Agri / Ind / Serv</th>
                            <th className="py-2.5 px-3">Source Citation</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                          {importReport.validRows.map((row) => (
                            <tr key={row.districtId} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {row.districtName}
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {row.gddpCurrentCr.toLocaleString('en-IN')}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-mono tabular-nums font-medium ${
                                  row.diff.gddpDeltaPct === 0
                                    ? 'text-slate-400'
                                    : row.diff.gddpDeltaPct > 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {row.diff.gddpDeltaPct > 0 ? '+' : ''}
                                {row.diff.gddpDeltaPct}%
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums">
                                {row.perCapitaIncomeRs.toLocaleString('en-IN')}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-mono tabular-nums font-medium ${
                                  row.diff.pciDeltaPct === 0
                                    ? 'text-slate-400'
                                    : row.diff.pciDeltaPct > 0
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-400'
                                }`}
                              >
                                {row.diff.pciDeltaPct > 0 ? '+' : ''}
                                {row.diff.pciDeltaPct}%
                              </td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                                {row.agricultureSharePct} / {row.industrySharePct} / {row.servicesSharePct}%
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-400 max-w-[200px] truncate">
                                {row.sourceRef} ({row.referenceYear})
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
