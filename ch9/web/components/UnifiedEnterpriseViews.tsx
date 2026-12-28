import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  Lock,
  Play,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import prebuiltData from '../../../ch7/data/ch7_prebuilt_bundle.json';
import type { Ch7PrebuiltBundle } from '../../../ch7/web/bundleTypes';
import {
  DistrictExplorerView,
  InvestmentMatrixView,
  PolicyScenarioLabView,
  SectorAnalysisView,
} from '../../../ch7/web/components/PrimaryViews';
import {
  ExecutiveReportCentreView,
  GisIntelligenceView,
  LivestockRuralView,
  Vision2047AndRiskView,
} from '../../../ch7/web/components/AdvancedViews';
import type { ComputedDistrictAnalytics } from '../../../src/types/economic';
import { useFirebase } from '../../../src/contexts/FirebaseContext';
import type { Ch7AiWorkflowFunction, OrchestratedAiTask } from '../../../ch7/core/types';

const bundle = prebuiltData as unknown as Ch7PrebuiltBundle;

export interface UnifiedEnhancedViewProps {
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  originalAnalytics: ComputedDistrictAnalytics[];
}

/**
 * 1. Advanced District Intelligence
 * Reconciles official FY 2023–24 DES observations + LGD/Mandal/Village geography + dissolved EPSG:4326 GIS
 * alongside the preserved Chapters 1–5 2024–25 calibrated analytical baseline (kept strictly separate).
 */
export const AdvancedDistrictIntelligenceView: React.FC<UnifiedEnhancedViewProps> = ({
  selectedDistrictId,
  onSelectDistrict,
  originalAnalytics,
}) => {
  const [subTab, setSubTab] = useState<'explorer' | 'gis_official' | 'provenance'>('explorer');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');

  const officialProfile =
    bundle.profiles.find((p) => p.districtId === selectedDistrictId) ?? bundle.profiles[0];
  const calibrated =
    originalAnalytics.find((a) => a.district.id === selectedDistrictId) ?? originalAnalytics[0];

  return (
    <div className="space-y-6">
      {/* Side-by-side Epistemic Separation Strip (Official FY 2023–24 vs Calibrated 2024–25 Baseline) */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {officialProfile.districtName} — Official vs. Calibrated Period Reconciliation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              LGD {officialProfile.lgdDistrictCode} · Legacy {calibrated.district.code} · {officialProfile.region} · Snapshot {bundle.snapshotVersion}
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('explorer')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'explorer'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              26-District Profile
            </button>
            <button
              type="button"
              onClick={() => setSubTab('gis_official')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'gis_official'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              Official GIS (EPSG:4326)
            </button>
            <button
              type="button"
              onClick={() => setSubTab('provenance')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === 'provenance'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              SHA-256 Registry
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mt-4 text-xs">
          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">Official DES GDDP (FY 2023–24)</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              ₹{(officialProfile.gddp2023_24Cr.value ?? 0).toLocaleString('en-IN')} Cr
            </div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-0.5">
              Official Observation · Rank #{officialProfile.gddpRank}/26
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">Calibrated Baseline (2024–25)</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              ₹{calibrated.district.gddpCurrentCr.toLocaleString('en-IN')} Cr
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Model Estimate (Ch. 1–5) · DEI {calibrated.deiScore}/100
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">Administrative Reference</div>
            <div className="text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
              {officialProfile.gazetteMandals2022} / {officialProfile.lgdActiveMandals}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              2022 Gazette vs Active LGD · {officialProfile.lgdVillagesCount} villages
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            <div className="text-slate-500 dark:text-slate-400">District Livestock / CFMS Fiscal</div>
            <div className="text-xs font-semibold font-mono text-amber-700 dark:text-amber-400 mt-1.5 break-words">
              UNAVAILABLE_OFFICIAL_DATA
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Never fabricated · Preserved transparently
            </div>
          </div>
        </div>
      </section>

      {/* Sub-view container (rendered on clean light canvas for high-contrast Ch7 analytical visuals) */}
      <div className="text-slate-900">
        {subTab === 'explorer' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-slate-600 dark:text-slate-300">
                Filter 26 verified districts by administrative region
              </span>
              <select
                aria-label="Filter official districts by region"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="border border-slate-300 dark:border-slate-700 rounded-md px-2.5 py-1.5 text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              >
                <option value="ALL">All 3 Regions (26)</option>
                <option value="Coastal Andhra">Coastal Andhra (12)</option>
                <option value="Rayalaseema">Rayalaseema (8)</option>
                <option value="North Andhra">North Andhra (6)</option>
              </select>
            </div>
            <DistrictExplorerView
              bundle={bundle}
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={onSelectDistrict}
              regionFilter={regionFilter}
            />
          </div>
        )}

        {subTab === 'gis_official' && (
          <GisIntelligenceView
            bundle={bundle}
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={onSelectDistrict}
          />
        )}

        {subTab === 'provenance' && <ExecutiveReportCentreView bundle={bundle} />}
      </div>
    </div>
  );
};

/**
 * 2. Investment Prioritization (10-Factor Index, 26x7 Matrix, 4 Strategic Corridors)
 */
export const UnifiedInvestmentPriorityView: React.FC<UnifiedEnhancedViewProps> = ({
  selectedDistrictId,
  onSelectDistrict,
}) => (
  <div className="text-slate-900">
    <InvestmentMatrixView
      bundle={bundle}
      selectedDistrictId={selectedDistrictId}
      onSelectDistrict={onSelectDistrict}
    />
  </div>
);

/**
 * 3. Historical Data Harmonization (13-District 2019 Livestock, 2007-2019 series, 679/688 Mandal Crosswalk)
 */
export const UnifiedHistoricalHarmonizationView: React.FC = () => (
  <div className="text-slate-900">
    <LivestockRuralView bundle={bundle} />
  </div>
);

/**
 * 4. Advanced Economic Scenarios (Conservative / Baseline / Optimistic Parametric Policy Lab)
 */
export const UnifiedAdvancedScenariosView: React.FC = () => (
  <div className="text-slate-900">
    <PolicyScenarioLabView bundle={bundle} />
  </div>
);

/**
 * 5. Integrated Fiscal & Sector Analysis (PRS FY 2022–26 State Actuals + 10-Domain Sector Coverage)
 */
export const UnifiedFiscalSectorView: React.FC = () => {
  const fiscal = bundle.stateFiscalHeadline ?? [];
  const fmtCr = (val: number | null | undefined) =>
    val === null || val === undefined ? '—' : `₹${val.toLocaleString('en-IN')}`;
  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              State Fiscal Accounts (PRS AP Budget Analysis · Official State Level)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Audited district-level CFMS revenue &amp; capex ledgers remain UNAVAILABLE_OFFICIAL_DATA and are never fabricated.
            </p>
          </div>
          <a
            href="/api/v2/export/csv"
            download="vijayaap_unified_rc9_26_districts.csv"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Unified CSV
          </a>
        </div>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-left">
                <th className="py-2 pr-3 font-medium">Fiscal Year (Stage)</th>
                <th className="py-2 px-3 text-right font-medium">GSDP (₹ Lakh Cr)</th>
                <th className="py-2 px-3 text-right font-medium">Net Exp. (₹ Cr)</th>
                <th className="py-2 px-3 text-right font-medium">Revenue Receipts (₹ Cr)</th>
                <th className="py-2 px-3 text-right font-medium">Capital Outlay (₹ Cr)</th>
                <th className="py-2 pl-3 text-right font-medium">Fiscal Deficit (% GSDP)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {fiscal.map((row) => (
                <tr key={`${row.fiscalYear}-${row.estimateStage}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2 pr-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.fiscalYear} · {row.estimateStage}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {row.gsdpCurrentLakhCr !== null ? `₹${row.gsdpCurrentLakhCr.toFixed(2)} L Cr` : '—'}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {fmtCr(row.netExpenditureCr)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {fmtCr(row.revenueReceiptsCr)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {fmtCr(row.capitalOutlayCr)}
                  </td>
                  <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {row.fiscalDeficitPctGsdp !== null ? `${row.fiscalDeficitPctGsdp}%` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="text-slate-900">
        <SectorAnalysisView bundle={bundle} />
      </div>
    </div>
  );
};

/**
 * 6. Agentic AI Decision Support (Wired to /api/v2/ai/tasks with Firebase Auth + Admin RBAC Approval)
 */
const WORKFLOW_OPTIONS: Array<{ id: Ch7AiWorkflowFunction; label: string; sampleQuery: string }> = [
  {
    id: 'economic_analysis',
    label: 'Economic Analysis & Evidence Audit',
    sampleQuery:
      'Summarize verified FY 2023–24 GDDP, per-capita income, and key development gaps for the selected district with explicit citations.',
  },
  {
    id: 'investment_opportunity_discovery',
    label: 'Investment Opportunity Discovery',
    sampleQuery:
      'Identify top heuristic investment sectors for the selected district while disclosing unavailable official datasets.',
  },
  {
    id: 'district_benchmarking',
    label: 'District Benchmarking & Disparity',
    sampleQuery:
      'Benchmark the selected district against state average per-capita income and top-5 share using verified DES data.',
  },
  {
    id: 'economic_scenario_analysis',
    label: '2034 & 2047 Scenario Analysis',
    sampleQuery:
      'Compare Conservative, Baseline, and Optimistic 2034 and 2047 conditional projections for the selected district.',
  },
  {
    id: 'official_data_research',
    label: 'Official Data Registry Research',
    sampleQuery:
      'Audit verified official dataset coverage across GDDP, 13-district livestock, 679/688 mandals, and state fiscal accounts.',
  },
  {
    id: 'data_quality_validation',
    label: 'Data Quality & Gap Validation',
    sampleQuery:
      'Report snapshot v6.0.0 data quality scores and enumerate all UNAVAILABLE_OFFICIAL_DATA items.',
  },
  {
    id: 'policy_executive_report',
    label: 'Executive Policy Decision Brief',
    sampleQuery:
      'Draft an executive policy decision brief grounded strictly in verified FY 2023–24 GDDP and PRS state fiscal data.',
  },
];

export const UnifiedAgenticAiDecisionView: React.FC<{ selectedDistrictId: string }> = ({
  selectedDistrictId,
}) => {
  const { user, isAdmin, profile, signInWithGoogle } = useFirebase();
  const [workflowFunction, setWorkflowFunction] =
    useState<Ch7AiWorkflowFunction>('investment_opportunity_discovery');
  const [query, setQuery] = useState<string>(WORKFLOW_OPTIONS[1].sampleQuery);
  const [tasks, setTasks] = useState<OrchestratedAiTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reviewerNote, setReviewerNote] = useState<string>('');

  const loadTasks = async () => {
    setLoadingTasks(true);
    try {
      const resp = await fetch('/api/v2/ai/tasks');
      if (resp.ok) {
        const json = (await resp.json()) as { data?: { tasks?: OrchestratedAiTask[] } };
        setTasks(json.data?.tasks ?? []);
      }
    } catch {
      // ignore initial offline load errors
    } finally {
      setLoadingTasks(false);
    }
  };

  useEffect(() => {
    loadTasks();
  }, []);

  const handleRunWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!user) {
      setErrorMsg('Sign in with a verified Google account to execute Agentic AI workflows.');
      return;
    }
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const resp = await fetch('/api/v2/ai/tasks', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          workflowFunction,
          query,
          districtId: selectedDistrictId,
          useLiveModel: true,
        }),
      });
      const payload = (await resp.json().catch(() => null)) as {
        data?: OrchestratedAiTask;
        error?: string;
      } | null;
      if (!resp.ok) {
        throw new Error(payload?.error || `Workflow request failed (HTTP ${resp.status})`);
      }
      if (payload?.data) {
        setTasks((prev) => [payload.data!, ...prev]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to run Agentic AI workflow.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (taskId: string, decision: 'APPROVED' | 'REJECTED') => {
    setErrorMsg(null);
    if (!user || !isAdmin) {
      setErrorMsg('Only verified Firebase Admin accounts can finalize human approval decisions.');
      return;
    }
    try {
      const token = await user.getIdToken();
      const resp = await fetch(`/api/v2/ai/tasks/${encodeURIComponent(taskId)}/decision`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          decision,
          reviewerName: profile?.displayName || user.displayName || user.email || 'Admin Reviewer',
          reviewerNote: reviewerNote.trim() || 'Reviewed and verified against official evidence citations.',
        }),
      });
      const payload = (await resp.json().catch(() => null)) as {
        data?: OrchestratedAiTask;
        error?: string;
      } | null;
      if (!resp.ok) {
        throw new Error(payload?.error || `Decision failed (HTTP ${resp.status})`);
      }
      if (payload?.data) {
        setTasks((prev) => prev.map((t) => (t.taskId === taskId ? payload.data! : t)));
        setReviewerNote('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to record approval decision.');
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              Governed 7-Workflow Agentic AI Decision Support
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Server-side Gemini Interactions API · Automatic citation &amp; numeric grounding audit · Firebase RBAC Human Approval
            </p>
          </div>
          <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
            {user ? (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Signed in as <strong>{isAdmin ? 'Admin' : 'Analyst'}</strong> ·{' '}
                  {isAdmin ? 'Can execute & approve' : 'Can execute (Admin required to approve)'}
                </span>
              </>
            ) : (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white font-medium hover:bg-blue-800 whitespace-nowrap"
              >
                <Lock className="w-3.5 h-3.5" />
                Sign in with Google to Run Workflows
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleRunWorkflow} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-1.5">
            <label
              htmlFor="ch9-ai-workflow"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Research Workflow (7 Governed Functions)
            </label>
            <select
              id="ch9-ai-workflow"
              value={workflowFunction}
              onChange={(e) => {
                const next = e.target.value as Ch7AiWorkflowFunction;
                setWorkflowFunction(next);
                const match = WORKFLOW_OPTIONS.find((w) => w.id === next);
                if (match) setQuery(match.sampleQuery);
              }}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              {WORKFLOW_OPTIONS.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Active District Scope: <span className="font-mono">{selectedDistrictId}</span>
            </p>
          </div>

          <div className="lg:col-span-6 space-y-1.5">
            <label
              htmlFor="ch9-ai-query"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Evidence-Bounded Analytical Question
            </label>
            <textarea
              id="ch9-ai-query"
              rows={2}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="lg:col-span-2 flex items-end">
            <button
              type="submit"
              disabled={submitting || !user}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              {submitting ? 'Auditing...' : 'Run Workflow'}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-800 dark:text-red-200">
            {errorMsg}
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Citation-Audited AI Task &amp; Human Governance Ledger ({tasks.length})
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            {loadingTasks ? 'Refreshing...' : 'Every output requires Admin sign-off before publication'}
          </span>
        </div>

        {tasks.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-lg">
            No Agentic AI tasks executed in this session yet. Sign in as a verified Analyst or Admin and run one of the 7 workflows above.
          </div>
        ) : (
          <div className="space-y-4">
            {tasks.map((task) => (
              <article
                key={task.taskId}
                className="border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">
                    {task.taskId} · {task.workflowFunction}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {task.executionMode} · Grounded {task.groundingAudit.groundedCount}/
                    {task.groundingAudit.totalNumericClaimsChecked} · Approval:{' '}
                    <strong className="text-slate-900 dark:text-slate-100">
                      {task.humanApproval.decision}
                    </strong>
                  </div>
                </div>

                <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {task.narrativeMarkdown}
                </p>

                {task.humanApproval.decision === 'PENDING' && (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={reviewerNote}
                      onChange={(e) => setReviewerNote(e.target.value)}
                      placeholder="Optional Admin review note..."
                      disabled={!isAdmin}
                      className="flex-1 min-w-[200px] rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      disabled={!isAdmin || !task.groundingAudit.antiFabricationPassed}
                      onClick={() => handleDecision(task.taskId, 'APPROVED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-emerald-700 text-white text-xs font-medium hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve (Admin)
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => handleDecision(task.taskId, 'REJECTED')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-red-700 text-white text-xs font-medium hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

/**
 * 7. Vision 2047 Intelligence (Long-Horizon 2034 & 2047 Conditional Trajectories & Risk Disclosure)
 */
export const UnifiedVision2047View: React.FC = () => (
  <div className="text-slate-900">
    <Vision2047AndRiskView bundle={bundle} />
  </div>
);
