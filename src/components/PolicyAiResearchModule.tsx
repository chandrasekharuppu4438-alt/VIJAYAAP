import React, { useEffect, useMemo, useRef, useState } from 'react';
import { authFetch } from '../lib/authFetch';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { Phase6ResearchPanel } from './phase6/Phase6ResearchPanel';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Square,
  Upload,
  Wrench,
  XCircle,
} from 'lucide-react';
import type {
  ActiveModule,
  ComputedDistrictAnalytics,
  ResearchMessage,
  ResearchSourceExcerpt,
  ResearchVerificationSummary,
} from '../types/economic';
import { AP_POLICIES, BLUEPRINT_PARTS, DATA_SOURCE_REGISTRY } from '../data/apSupplemental';
import { hybridSearchRag, type RagSourceType } from '../ai/ragEngine';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  computeSha256Hex,
  createDatasetManifest,
  listDatasetManifests,
  publishDistrictOverride,
  reviewDatasetManifest,
  type CloudDatasetManifest,
} from '../services/firestoreService';

interface PolicyAiResearchModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  onNavigate: (module: ActiveModule) => void;
}

const SUGGESTED_PROMPTS = [
  'Calculate a 120 km GIS port & SEZ catchment around Visakhapatnam and evaluate an investment DCF for logistics.',
  'Run the ETS 5-year forecast and SHAP drivers for Tirupati, plus applicable AP industrial and IT policies.',
  'Compare DEI scores and sectoral diversification across the top 5 Coastal Andhra vs Rayalaseema districts.',
  'Summarise 2007 vs 2019 livestock census trends and explain the 13-to-26 boundary harmonisation rule.',
];

const TOOL_LABELS: Record<string, string> = {
  search_knowledge_base: 'Hybrid RAG Search',
  query_district_analytics: 'District Analytics Query',
  compute_gis_catchment: 'WGS84 GIS Catchment',
  run_investment_dcf: 'Project Finance DCF',
  run_ml_and_forecast_diagnostic: 'Phase 4 ML & ETS Engine',
};

function createWelcomeMessage(): ResearchMessage {
  return {
    id: 'welcome-1',
    role: 'assistant',
    content:
      'Welcome to the AP Economic Intelligence Agentic Research Assistant. Ask multi-turn questions about the 26 Andhra Pradesh districts, WGS84 port catchments, project finance DCF valuations, Phase 4 ETS forecasts and SHAP drivers, livestock trends, or AP Government policies. Responses stream live with verifiable RAG excerpts and deterministic tool traces.',
    timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
    citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
  };
}

export const PolicyAiResearchModule: React.FC<PolicyAiResearchModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
  onNavigate,
}) => {
  const { authReady, user, isAdmin, publishedOverrides, refreshOverrides, signInWithGoogle } = useFirebase();
  const isCloudSignedIn = Boolean(authReady && user?.emailVerified);

  const [messages, setMessages] = useState<ResearchMessage[]>(() => [createWelcomeMessage()]);
  const [queryInput, setQueryInput] = useState('');
  const [language, setLanguage] = useState<'en' | 'te-en'>('en');
  const [isAsking, setIsAsking] = useState(false);
  const [expandedSourcesMsgId, setExpandedSourcesMsgId] = useState<string | null>(null);
  const [activeExcerptChunk, setActiveExcerptChunk] = useState<ResearchSourceExcerpt | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const [reportType, setReportType] = useState('District Economic Intelligence Brief');
  const [generatedReport, setGeneratedReport] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);

  const [kbMode, setKbMode] = useState<'policies' | 'rag'>('policies');
  const [policySearch, setPolicySearch] = useState('');
  const [policyCategory, setPolicyCategory] = useState<string>('All');
  const [ragQuery, setRagQuery] = useState('port logistics industrial incentives visakhapatnam');
  const [ragSourceFilter, setRagSourceFilter] = useState<'all' | RagSourceType>('all');
  const [activeGovernanceTab, setActiveGovernanceTab] = useState<'sources' | 'ingestion' | 'blueprint'>('sources');

  // Firestore Dataset Ingestion & Provenance state
  const [manifests, setManifests] = useState<CloudDatasetManifest[]>([]);
  const [manifestType, setManifestType] = useState<CloudDatasetManifest['datasetType']>('districts_26');
  const [sourceName, setSourceName] = useState('');
  const [publisher, setPublisher] = useState('AP Directorate of Economics & Statistics (DES)');
  const [referenceYear, setReferenceYear] = useState('2024-25');
  const [sourceUrl, setSourceUrl] = useState('https://apdes.ap.gov.in');
  const [manifestNotes, setManifestNotes] = useState('');
  const [computedHash, setComputedHash] = useState('');
  const [detectedRecords, setDetectedRecords] = useState<number>(26);
  const [ingestionBusy, setIngestionBusy] = useState(false);
  const [ingestionFeedback, setIngestionFeedback] = useState<string | null>(null);

  // Admin Verified District Override state
  const [ovDistrictId, setOvDistrictId] = useState(selectedDistrictId);
  const [ovGddp, setOvGddp] = useState('');
  const [ovNddp, setOvNddp] = useState('');
  const [ovPci, setOvPci] = useState('');
  const [ovPop, setOvPop] = useState('');
  const [ovMandals, setOvMandals] = useState('');
  const [ovAgri, setOvAgri] = useState('');
  const [ovInd, setOvInd] = useState('');
  const [ovServ, setOvServ] = useState('');
  const [ovSourceRef, setOvSourceRef] = useState('AP Socio-Economic Survey 2024-25 (DES Official)');
  const [ovRefYear, setOvRefYear] = useState('2024-25');
  const [ovBusy, setOvBusy] = useState(false);
  const [ovFeedback, setOvFeedback] = useState<string | null>(null);

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  useEffect(() => {
    setOvDistrictId(selectedDistrictId);
  }, [selectedDistrictId]);

  useEffect(() => {
    const target = analytics.find((a) => a.district.id === ovDistrictId);
    if (!target) return;
    const existing = publishedOverrides[ovDistrictId];
    setOvGddp(String(existing?.gddpCurrentCr ?? target.district.gddpCurrentCr));
    setOvNddp(String(existing?.nddpCurrentCr ?? target.district.nddpCurrentCr));
    setOvPci(String(existing?.perCapitaIncomeRs ?? target.district.perCapitaIncomeRs));
    setOvPop(String(existing?.populationLakhs ?? target.district.populationLakhs));
    setOvMandals(String(existing?.mandals ?? target.district.mandals));
    setOvAgri(String(existing?.agricultureSharePct ?? target.district.agricultureSharePct));
    setOvInd(String(existing?.industrySharePct ?? target.district.industrySharePct));
    setOvServ(String(existing?.servicesSharePct ?? target.district.servicesSharePct));
    if (existing?.sourceRef) setOvSourceRef(existing.sourceRef);
    if (existing?.referenceYear) setOvRefYear(existing.referenceYear);
  }, [ovDistrictId, analytics, publishedOverrides]);

  useEffect(() => {
    if (!isCloudSignedIn || !user) {
      setManifests([]);
      return;
    }
    let active = true;
    listDatasetManifests(user.uid, isAdmin)
      .then((rows) => {
        if (active) setManifests(rows);
      })
      .catch((err) => {
        if (active) {
          setIngestionFeedback(err instanceof Error ? err.message : 'Unable to load dataset manifests.');
        }
      });
    return () => {
      active = false;
    };
  }, [isCloudSignedIn, user, isAdmin]);

  const handleDatasetFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIngestionFeedback(null);
    try {
      const text = await file.text();
      const hex = await computeSha256Hex(text);
      setComputedHash(hex);
      if (!sourceName.trim()) setSourceName(file.name.replace(/\.[^.]+$/, ''));

      if (file.name.endsWith('.json') || file.name.endsWith('.geojson')) {
        const parsed = JSON.parse(text) as unknown;
        if (Array.isArray(parsed)) {
          setDetectedRecords(Math.max(1, parsed.length));
        } else if (
          parsed &&
          typeof parsed === 'object' &&
          Array.isArray((parsed as { features?: unknown[] }).features)
        ) {
          setDetectedRecords(Math.max(1, (parsed as { features: unknown[] }).features.length));
        }
      } else {
        const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
        setDetectedRecords(Math.max(1, lines.length - 1));
      }
    } catch {
      setIngestionFeedback('Could not parse uploaded file. Provide a valid UTF-8 CSV, JSON, or GeoJSON file.');
    }
  };

  const handleSubmitManifest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isCloudSignedIn || !user) return;
    if (!sourceName.trim() || !/^[a-f0-9]{64}$/.test(computedHash)) {
      setIngestionFeedback('Select a dataset file to compute its SHA-256 checksum and enter a source name.');
      return;
    }
    setIngestionBusy(true);
    setIngestionFeedback(null);
    try {
      const created = await createDatasetManifest({
        ownerId: user.uid,
        datasetType: manifestType,
        sourceName,
        publisher,
        referenceYear,
        sourceUrl: sourceUrl.startsWith('http') ? sourceUrl : 'https://apdes.ap.gov.in',
        sha256: computedHash,
        recordCount: detectedRecords,
        notes: manifestNotes,
      });
      setManifests((prev) => [created, ...prev]);
      setSourceName('');
      setComputedHash('');
      setManifestNotes('');
      setIngestionFeedback('Provenance manifest submitted to Firestore (status: pending_review).');
    } catch (err) {
      setIngestionFeedback(err instanceof Error ? err.message : 'Unable to submit dataset manifest.');
    } finally {
      setIngestionBusy(false);
    }
  };

  const handleReviewManifest = async (id: string, status: 'verified_official' | 'rejected') => {
    if (!isAdmin) return;
    setIngestionBusy(true);
    try {
      await reviewDatasetManifest(
        id,
        status,
        status === 'verified_official' ? 'Verified against official publisher checksum.' : 'Rejected during provenance audit.'
      );
      setManifests((prev) => prev.map((m) => (m.id === id ? { ...m, validationStatus: status } : m)));
    } catch (err) {
      setIngestionFeedback(err instanceof Error ? err.message : 'Unable to update manifest status.');
    } finally {
      setIngestionBusy(false);
    }
  };

  const handlePublishOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !user) return;
    const agri = Number(ovAgri);
    const ind = Number(ovInd);
    const serv = Number(ovServ);
    const shareSum = agri + ind + serv;
    if (shareSum < 99.5 || shareSum > 100.5) {
      setOvFeedback(`Sectoral shares must sum to 100% (currently ${shareSum.toFixed(1)}%).`);
      return;
    }
    setOvBusy(true);
    setOvFeedback(null);
    try {
      await publishDistrictOverride({
        districtId: ovDistrictId,
        gddpCurrentCr: Math.max(100, Number(ovGddp)),
        nddpCurrentCr: Math.max(100, Number(ovNddp)),
        perCapitaIncomeRs: Math.max(10000, Number(ovPci)),
        populationLakhs: Math.max(0.1, Number(ovPop)),
        mandals: Math.max(1, Math.round(Number(ovMandals))),
        agricultureSharePct: agri,
        industrySharePct: ind,
        servicesSharePct: serv,
        sourceRef: ovSourceRef,
        referenceYear: ovRefYear,
        isPublished: true,
        updatedBy: user.uid,
      });
      await refreshOverrides();
      setOvFeedback(`Published verified official override for ${ovDistrictId} to Firestore. All 7 workspaces updated live.`);
    } catch (err) {
      setOvFeedback(err instanceof Error ? err.message : 'Failed to publish official override.');
    } finally {
      setOvBusy(false);
    }
  };

  // Policy-to-District Relevance Scoring (Chapter 31.5)
  const rankedPolicies = useMemo(() => {
    const q = policySearch.trim().toLowerCase();
    return AP_POLICIES.filter((p) => {
      const matchCat = policyCategory === 'All' || p.category === policyCategory;
      const matchQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.authority.toLowerCase().includes(q);
      return matchCat && matchQ;
    })
      .map((p) => {
        let score = 62;
        if (p.targetRegions.includes(selected.district.region)) score += 14;
        if (p.category === 'Industrial Development' && selected.district.manufacturingIndex >= 70) score += 18;
        if (p.category === 'Agriculture & Food Processing' && selected.district.agricultureSharePct >= 34) score += 20;
        if (p.category === 'Maritime & Logistics' && selected.district.portRailAccessScore >= 80) score += 19;
        if (p.category === 'Renewable Energy' && selected.district.region === 'Rayalaseema') score += 21;
        if (p.category === 'IT & Electronics' && selected.district.urbanisationPct >= 38) score += 20;
        if (p.category === 'MSME & Skills' && selected.deiScore < 65) score += 18;
        return { policy: p, relevanceScore: Math.min(97, score) };
      })
      .sort((a, b) => b.relevanceScore - a.relevanceScore);
  }, [policySearch, policyCategory, selected]);

  const ragPreviewChunks = useMemo(() => {
    const q = ragQuery.trim();
    if (q.length < 2) return [];
    return hybridSearchRag({
      query: q,
      sourceType: ragSourceFilter === 'all' ? undefined : ragSourceFilter,
      selectedDistrictId,
      topK: 8,
    });
  }, [ragQuery, ragSourceFilter, selectedDistrictId]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCancelStream = () => {
    abortControllerRef.current?.abort();
  };

  const handleResetThread = () => {
    abortControllerRef.current?.abort();
    setIsAsking(false);
    setExpandedSourcesMsgId(null);
    setActiveExcerptChunk(null);
    setMessages([createWelcomeMessage()]);
  };

  const sendResearchQuery = async (customQuery?: string) => {
    const text = (customQuery ?? queryInput).trim();
    if (!text || isAsking) return;

    const nowLabel = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const userMsg: ResearchMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: nowLabel,
      contextLabel: `Context: ${selected.district.name}`,
    };
    const assistantMsgId = `a-${Date.now() + 1}`;
    const placeholderAssistant: ResearchMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      timestamp: nowLabel,
      sources: [],
      toolTraces: [],
      isStreaming: true,
    };

    // Build multi-turn payload from prior non-error messages (capped at last 10 turns + current)
    const priorHistory = messages
      .filter((m) => !m.isError && m.id !== 'welcome-1' && m.content.trim().length > 0)
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.content }));
    const payloadMessages = [...priorHistory, { role: 'user' as const, content: text }];

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    if (!customQuery) setQueryInput('');
    setIsAsking(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const updateAssistant = (updater: (msg: ResearchMessage) => ResearchMessage) => {
      setMessages((prev) => prev.map((m) => (m.id === assistantMsgId ? updater(m) : m)));
    };

    try {
      const response = await authFetch('/api/v1/ai/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          selectedDistrictId,
          language,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || 'Unable to start streaming research request.');
      }

      if (!response.body) {
        throw new Error('Streaming response body unavailable.');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      const dispatchSseBlock = (block: string) => {
        const lines = block.split('\n');
        let eventType = 'message';
        const dataLines: string[] = [];
        for (const rawLine of lines) {
          const line = rawLine.trimEnd();
          if (line.startsWith('event:')) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith('data:')) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;

        let parsed: Record<string, unknown>;
        try {
          parsed = JSON.parse(dataLines.join('\n')) as Record<string, unknown>;
        } catch {
          return;
        }

        if (eventType === 'sources' && Array.isArray(parsed.chunks)) {
          const chunks = parsed.chunks as ResearchSourceExcerpt[];
          updateAssistant((m) => ({ ...m, sources: chunks }));
        } else if (eventType === 'tool_start') {
          const callId = String(parsed.callId ?? '');
          const name = String(parsed.name ?? 'tool');
          updateAssistant((m) => ({
            ...m,
            toolTraces: [...(m.toolTraces ?? []), { callId, name, status: 'running' }],
          }));
        } else if (eventType === 'tool_result') {
          const callId = String(parsed.callId ?? '');
          const summary = String(parsed.summary ?? 'Completed');
          updateAssistant((m) => ({
            ...m,
            toolTraces: (m.toolTraces ?? []).map((t) =>
              t.callId === callId ? { ...t, status: 'done', summary } : t
            ),
          }));
        } else if (eventType === 'token' && typeof parsed.text === 'string') {
          const chunkText = parsed.text;
          updateAssistant((m) => ({ ...m, content: `${m.content}${chunkText}` }));
        } else if (eventType === 'verified') {
          const report = parsed as unknown as ResearchVerificationSummary;
          updateAssistant((m) => ({
            ...m,
            verification: report,
            citations: report.verifiedCitations,
          }));
        } else if (eventType === 'error') {
          const errMsg = String(parsed.error ?? 'Streaming error occurred.');
          updateAssistant((m) => ({
            ...m,
            content: m.content ? `${m.content}\n\n[Error: ${errMsg}]` : `Research service error: ${errMsg}`,
            isError: !m.content,
            isStreaming: false,
          }));
        } else if (eventType === 'done') {
          updateAssistant((m) => ({ ...m, isStreaming: false }));
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() ?? '';
        for (const block of parts) {
          if (block.trim()) dispatchSseBlock(block);
        }
      }
      if (buffer.trim()) dispatchSseBlock(buffer);
      updateAssistant((m) => ({ ...m, isStreaming: false }));
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        updateAssistant((m) => ({
          ...m,
          content: m.content ? `${m.content}\n\n[Stream cancelled by researcher]` : 'Request cancelled.',
          isStreaming: false,
        }));
      } else {
        const msg = err instanceof Error ? err.message : 'Request failed.';
        updateAssistant((m) => ({
          ...m,
          content: `Research service error: ${msg}`,
          isError: true,
          isStreaming: false,
        }));
      }
    } finally {
      abortControllerRef.current = null;
      setIsAsking(false);
    }
  };

  const handleGenerateAiReport = async () => {
    if (isGeneratingReport) return;
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const response = await authFetch('/api/v1/ai/report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          districtId: selectedDistrictId,
          reportType,
        }),
      });
      const data = (await response.json()) as { report?: string; error?: string };
      if (!response.ok || !data.report) {
        throw new Error(data.error || 'Failed to generate automated report.');
      }
      setGeneratedReport(data.report);
    } catch (err: unknown) {
      setReportError(err instanceof Error ? err.message : 'Unable to generate report.');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const downloadReportMarkdown = () => {
    if (!generatedReport) return;
    const header = `# AP Economic Intelligence AI — ${reportType}\nDistrict Context: ${selected.district.name} (${selected.district.code})\nGenerated: ${new Date().toISOString()}\n\n`;
    const blob = new Blob([header + generatedReport], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-economic-report-${selected.district.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const categories = ['All', ...Array.from(new Set(AP_POLICIES.map((p) => p.category)))];

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="executive" />
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Policy Knowledge Base, Grounded AI Assistant &amp; Automated Reporting · Chapters 31–35 &amp; 46–50
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Policy Intelligence &amp; AI Economic Research Workspace
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select district context"
            value={selectedDistrictId}
            onChange={(e) => onSelectDistrict(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {analytics.map((a) => (
              <option key={a.district.id} value={a.district.id}>
                Context: {a.district.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'en'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLanguage('te-en')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                language === 'te-en'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Telugu + English
            </button>
          </div>
        </div>
      </div>

      {/* Main Split: Conversational AI Research Assistant (7 cols) + Automated Report Studio (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* AI Economic Research Assistant (Streaming Multi-Turn Agentic RAG) */}
        <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Streaming Multi-Turn Agentic Economic Assistant
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Hybrid BM25 + Semantic RAG · 5 Deterministic Tools (DEI, GIS, DCF, ML/ETS) · Citation Verifier
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {selected.district.code}
              </span>
              <button
                type="button"
                onClick={handleResetThread}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                title="Clear conversation history"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>
          </div>

          {/* Messages */}
          <div
            ref={chatScrollRef}
            className="p-5 space-y-4 h-[430px] overflow-y-auto bg-slate-50/50 dark:bg-slate-950/40"
          >
            {messages.map((msg) => {
              const isSourcesExpanded = expandedSourcesMsgId === msg.id;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[92%] rounded-xl px-4 py-3 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-slate-900 dark:bg-blue-700 text-white whitespace-pre-wrap'
                        : msg.isError
                        ? 'bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-300 whitespace-pre-wrap'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {/* Live Deterministic Tool Execution Traces */}
                    {msg.toolTraces && msg.toolTraces.length > 0 && (
                      <div className="mb-2.5 pb-2.5 border-b border-slate-100 dark:border-slate-800 space-y-1.5">
                        {msg.toolTraces.map((trace) => (
                          <div
                            key={trace.callId}
                            className="flex items-start gap-2 text-[11px] bg-slate-50 dark:bg-slate-950/60 border border-slate-200/70 dark:border-slate-800 rounded-md px-2.5 py-1.5"
                          >
                            {trace.status === 'running' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700 shrink-0 mt-0.5" />
                            ) : (
                              <Wrench className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {TOOL_LABELS[trace.name] ?? trace.name}
                              </span>
                              {trace.summary && (
                                <span className="block font-mono text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {trace.summary}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Streamed Message Content */}
                    <div className="whitespace-pre-wrap">
                      {msg.content || (msg.isStreaming ? 'Retrieving grounded RAG excerpts and invoking analytical tools...' : '')}
                      {msg.isStreaming && msg.content && (
                        <span className="inline-block w-1.5 h-3.5 ml-0.5 bg-blue-600 align-middle animate-pulse" />
                      )}
                    </div>

                    {/* Verification & Clickable Source Excerpts Footer */}
                    {msg.role === 'assistant' && !msg.isError && (
                      <>
                        {msg.verification && (
                          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                msg.verification.groundingStatus === 'verified'
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                              }`}
                            >
                              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                              {msg.verification.groundingStatus === 'verified'
                                ? 'Verified Grounding'
                                : 'Review Advisory'}
                              {msg.verification.totalNumericMentions > 0 && (
                                <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400 ml-1">
                                  ({msg.verification.groundedNumbersCount}/{msg.verification.totalNumericMentions} figures matched)
                                </span>
                              )}
                            </span>
                            {msg.verification.invalidPolicyMentions.length > 0 && (
                              <span className="text-amber-700 dark:text-amber-400 font-mono">
                                Unverified ID: {msg.verification.invalidPolicyMentions.join(', ')}
                              </span>
                            )}
                          </div>
                        )}

                        {msg.citations && msg.citations.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                            Citations: {msg.citations.join(' · ')}
                          </div>
                        )}

                        {msg.sources && msg.sources.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSourcesMsgId(isSourcesExpanded ? null : msg.id)
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline"
                            >
                              {isSourcesExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                              {isSourcesExpanded
                                ? 'Hide Retrieved RAG Excerpts'
                                : `Inspect ${msg.sources.length} Verified Source Excerpts`}
                            </button>

                            {isSourcesExpanded && (
                              <div className="mt-2 space-y-1.5">
                                {msg.sources.map((src) => (
                                  <button
                                    key={src.chunkId}
                                    type="button"
                                    onClick={() =>
                                      setActiveExcerptChunk(
                                        activeExcerptChunk?.chunkId === src.chunkId ? null : src
                                      )
                                    }
                                    className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-blue-600 transition-colors"
                                  >
                                    <div className="flex items-center justify-between gap-2 text-[11px]">
                                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                        [{src.sourceId}] {src.title}
                                      </span>
                                      <span className="font-mono tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                                        RRF {src.hybridScore}%
                                      </span>
                                    </div>
                                    {activeExcerptChunk?.chunkId === src.chunkId ? (
                                      <div className="mt-1.5 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                                        <p>{src.excerpt}</p>
                                        <p className="font-mono text-[10px] text-slate-400">
                                          Chunk {src.chunkId} · BM25 {src.bm25Score} · Semantic {src.semanticScore} · {src.reference}
                                        </p>
                                      </div>
                                    ) : (
                                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                        {src.excerpt}
                                      </p>
                                    )}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                  <span className="mt-1 text-[10px] text-slate-400 font-mono tabular-nums">
                    {msg.role === 'user' ? 'Researcher' : 'Agentic Assistant'} · {msg.timestamp}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Suggested Queries */}
          <div className="px-4 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 flex gap-2 overflow-x-auto">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => sendResearchQuery(prompt)}
                disabled={isAsking}
                className="text-[11px] text-left px-2.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-blue-700 hover:text-blue-700 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
              >
                {prompt.length > 58 ? `${prompt.slice(0, 58)}…` : prompt}
              </button>
            ))}
          </div>

          {/* Input Bar with Live Cancel Control */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendResearchQuery();
            }}
            className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              type="text"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder={`Ask follow-ups about ${selected.district.name}, GIS catchments, DCF valuations, or AP policies...`}
              className="flex-1 px-3.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
            {isAsking ? (
              <button
                type="button"
                onClick={handleCancelStream}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Square className="w-3 h-3 fill-current" />
                Stop
              </button>
            ) : (
              <button
                type="submit"
                disabled={!queryInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                Stream
              </button>
            )}
          </form>
        </div>

        {/* Automated Executive Report Writer (Chapter 46) */}
        <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Automated Executive Report Generator (Chapter 46)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Synthesise structured decision-support briefs for {selected.district.name} and export as Markdown
            </p>
          </div>

          <div className="space-y-3">
            <div>
              <label htmlFor="report-type" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Report Template
              </label>
              <select
                id="report-type"
                value={reportType}
                onChange={(e) => setReportType(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                <option>District Economic Intelligence Brief</option>
                <option>Investment Opportunity &amp; Sector Assessment</option>
                <option>Policy Alignment &amp; Scheme Relevance Report</option>
                <option>2034 &amp; 2047 Long-Term Development Scenario Memo</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateAiReport}
                disabled={isGeneratingReport}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors"
              >
                {isGeneratingReport ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Drafting Report...
                  </>
                ) : (
                  <>
                    <FileText className="w-3.5 h-3.5" />
                    Generate AI Report
                  </>
                )}
              </button>

              {generatedReport && (
                <button
                  type="button"
                  onClick={downloadReportMarkdown}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export .MD
                </button>
              )}
            </div>
          </div>

          {reportError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {reportError}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 h-[300px] overflow-y-auto text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
            {generatedReport ? (
              generatedReport
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 px-4">
                <FileText className="w-6 h-6 mb-2 opacity-60" />
                <p className="font-medium text-slate-600 dark:text-slate-300">
                  Ready to draft {reportType}
                </p>
                <p className="mt-1 text-[11px]">
                  Click &ldquo;Generate AI Report&rdquo; to compile verified baseline metrics, sectoral structure, policy citations, and risk notes for {selected.district.name}.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Government Policy Catalogue & Hybrid RAG Knowledge Explorer (Chapters 31–33) */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Andhra Pradesh Policy Knowledge Base &amp; Hybrid RAG Corpus
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {kbMode === 'policies' ? (
                <>
                  Ranked dynamically by analytical relevance to{' '}
                  <span className="font-medium text-slate-700 dark:text-slate-200">{selected.district.name}</span> (Chapter 31.5)
                </>
              ) : (
                'Hybrid BM25 + Dense Semantic Reciprocal Rank Fusion over indexed policy, district, livestock, crosswalk & methodology chunks'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
              <button
                type="button"
                onClick={() => setKbMode('policies')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  kbMode === 'policies'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Policy Relevance (6)
              </button>
              <button
                type="button"
                onClick={() => setKbMode('rag')}
                className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  kbMode === 'rag'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Hybrid RAG Search
              </button>
            </div>

            {kbMode === 'policies' ? (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={policySearch}
                    onChange={(e) => setPolicySearch(e.target.value)}
                    placeholder="Search policies or incentives..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-52"
                  />
                </div>
                <select
                  aria-label="Filter policy category"
                  value={policyCategory}
                  onChange={(e) => setPolicyCategory(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={ragQuery}
                    onChange={(e) => setRagQuery(e.target.value)}
                    placeholder="Query chunks (e.g. shrimp, solar, SHAP)..."
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 w-60"
                  />
                </div>
                <select
                  aria-label="Filter RAG source type"
                  value={ragSourceFilter}
                  onChange={(e) => setRagSourceFilter(e.target.value as 'all' | RagSourceType)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="all">All Corpus Types</option>
                  <option value="policy">Policies</option>
                  <option value="district">26 Districts</option>
                  <option value="livestock">13-Dist Livestock</option>
                  <option value="crosswalk">Boundary Crosswalk</option>
                  <option value="methodology">Methodology</option>
                </select>
              </>
            )}
          </div>
        </div>

        {kbMode === 'policies' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {rankedPolicies.map(({ policy, relevanceScore }) => (
              <div
                key={policy.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="font-mono">
                      {policy.id} · {policy.validityPeriod} · {policy.category}
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">
                      Relevance {relevanceScore}/100
                    </span>
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {policy.title}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{policy.authority}</p>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {policy.summary}
                  </p>
                  <ul className="mt-2.5 space-y-1 text-xs text-slate-600 dark:text-slate-400 list-disc pl-4">
                    {policy.incentives.map((inc) => (
                      <li key={inc}>{inc}</li>
                    ))}
                  </ul>
                </div>
                <p className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  Eligibility: {policy.eligibility} · Ref: {policy.sourceReference}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {ragPreviewChunks.map((chunk) => (
              <div
                key={chunk.chunkId}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-950/40 flex flex-col justify-between gap-2.5"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {chunk.chunkId} · {chunk.sourceType}
                    </span>
                    <span className="font-semibold text-blue-700 dark:text-blue-400">
                      RRF {chunk.hybridScore}% · BM25 {chunk.bm25Score} · Sem {chunk.semanticScore}
                    </span>
                  </div>
                  <h3 className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {chunk.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {chunk.excerpt}
                  </p>
                </div>
                <p className="pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                  Source: {chunk.reference}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Governance: Official Data Source Registry & 50-Chapter Blueprint Index */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
              Data Governance Registry &amp; 50-Chapter Implementation Architecture
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Source provenance, quality scores (Chapter 11.7), and full 10-part blueprint traceability
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
            <button
              type="button"
              onClick={() => setActiveGovernanceTab('sources')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeGovernanceTab === 'sources'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              Official Source Registry (8)
            </button>
            <button
              type="button"
              onClick={() => setActiveGovernanceTab('ingestion')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeGovernanceTab === 'ingestion'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Cloud className="w-3 h-3" />
              Firestore Ingestion &amp; Overrides
            </button>
            <button
              type="button"
              onClick={() => setActiveGovernanceTab('blueprint')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeGovernanceTab === 'blueprint'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              50-Chapter Blueprint Map
            </button>
          </div>
        </div>

        {activeGovernanceTab === 'sources' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-600 dark:text-slate-400">
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Dataset / Source</th>
                  <th className="py-3 px-4">Publisher</th>
                  <th className="py-3 px-4">Period</th>
                  <th className="py-3 px-4">Geography</th>
                  <th className="py-3 px-4 text-right">DQ Score</th>
                  <th className="py-3 px-4">Stage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {DATA_SOURCE_REGISTRY.map((ds) => (
                  <tr key={ds.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-4 font-mono text-slate-500">{ds.id}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                      {ds.name}
                      <span className="block text-[11px] font-normal text-slate-500">{ds.intendedUse}</span>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{ds.publisher}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums text-slate-600 dark:text-slate-400">
                      {ds.referenceYear}
                    </td>
                    <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">{ds.geography}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                      {ds.qualityScore}/100
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300">
                      {ds.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : activeGovernanceTab === 'ingestion' ? (
          <div className="p-5 space-y-6">
            {!isCloudSignedIn ? (
              <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Sign in with Google to use Firestore Data Ingestion &amp; Provenance
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Verified analysts can register official DES/DAHD/Gazette dataset SHA-256 checksums; Admins can approve manifests and publish verified district overrides across all 7 modules.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => signInWithGoogle()}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign in with Google
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Left: Official Dataset Provenance Uploader */}
                  <form
                    onSubmit={handleSubmitManifest}
                    className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Register Official Dataset Manifest (SHA-256)
                      </h3>
                      <Upload className="w-4 h-4 text-slate-400" />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Upload an official DES, DAHD, Revenue Gazette, or Survey of India CSV/JSON/GeoJSON file to compute its client-side SHA-256 fingerprint and log provenance in Firestore.
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Dataset Type</label>
                        <select
                          value={manifestType}
                          onChange={(e) => setManifestType(e.target.value as CloudDatasetManifest['datasetType'])}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        >
                          <option value="districts_26">26-District Economic Baseline</option>
                          <option value="livestock_13">13-District Livestock Census</option>
                          <option value="crosswalk_13_26">13-to-26 Gazette Crosswalk</option>
                          <option value="geojson_26">26-District GeoJSON Boundaries</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Reference Year</label>
                        <input
                          type="text"
                          value={referenceYear}
                          onChange={(e) => setReferenceYear(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Source Name</label>
                        <input
                          type="text"
                          value={sourceName}
                          onChange={(e) => setSourceName(e.target.value)}
                          placeholder="e.g., AP Socio-Economic Survey 2024-25"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Publisher</label>
                        <input
                          type="text"
                          value={publisher}
                          onChange={(e) => setPublisher(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="text-xs">
                      <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Official Source URL</label>
                      <input
                        type="url"
                        value={sourceUrl}
                        onChange={(e) => setSourceUrl(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>

                    <div className="text-xs">
                      <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Select Official File (.csv, .json, .geojson)
                      </label>
                      <input
                        type="file"
                        accept=".csv,.json,.geojson"
                        onChange={handleDatasetFileChange}
                        className="block w-full text-xs text-slate-600 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-slate-900 dark:file:bg-slate-100 file:text-white dark:file:text-slate-900 cursor-pointer"
                      />
                      {computedHash && (
                        <p className="mt-1.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400 break-all">
                          SHA-256: {computedHash} ({detectedRecords} records detected)
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={ingestionBusy || !computedHash}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
                    >
                      {ingestionBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                      Submit Provenance Manifest to Firestore
                    </button>

                    {ingestionFeedback && (
                      <p className="text-xs text-slate-700 dark:text-slate-300">{ingestionFeedback}</p>
                    )}
                  </form>

                  {/* Right: Admin Verified District Override Publisher */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Verified Official District Overrides (Live Sync)
                      </h3>
                      <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    </div>
                    {isAdmin ? (
                      <form onSubmit={handlePublishOverride} className="space-y-3 text-xs">
                        <p className="text-slate-500 dark:text-slate-400">
                          Admin control: Publish verified DES / Gazette district indicators to <code className="font-mono">/districtOverrides</code> to immediately override baseline values across all 7 modules.
                        </p>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          <div className="col-span-2 sm:col-span-3">
                            <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Target District</label>
                            <select
                              value={ovDistrictId}
                              onChange={(e) => setOvDistrictId(e.target.value)}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                            >
                              {analytics.map((a) => (
                                <option key={a.district.id} value={a.district.id}>
                                  {a.district.name} {publishedOverrides[a.district.id] ? '· [Verified Override Active]' : ''}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">GDDP Curr (Cr)</label>
                            <input type="number" step="1" value={ovGddp} onChange={(e) => setOvGddp(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">NDDP Curr (Cr)</label>
                            <input type="number" step="1" value={ovNddp} onChange={(e) => setOvNddp(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">PCI (INR/yr)</label>
                            <input type="number" step="100" value={ovPci} onChange={(e) => setOvPci(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Pop (Lakhs)</label>
                            <input type="number" step="0.01" value={ovPop} onChange={(e) => setOvPop(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Mandals</label>
                            <input type="number" step="1" value={ovMandals} onChange={(e) => setOvMandals(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Ref Year</label>
                            <input type="text" value={ovRefYear} onChange={(e) => setOvRefYear(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Agri %</label>
                            <input type="number" step="0.1" value={ovAgri} onChange={(e) => setOvAgri(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Ind %</label>
                            <input type="number" step="0.1" value={ovInd} onChange={(e) => setOvInd(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                          <div>
                            <label className="block text-slate-500 mb-0.5">Serv %</label>
                            <input type="number" step="0.1" value={ovServ} onChange={(e) => setOvServ(e.target.value)} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-slate-500 mb-0.5">Official Citation / Publication Reference</label>
                          <input
                            type="text"
                            value={ovSourceRef}
                            onChange={(e) => setOvSourceRef(e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={ovBusy}
                          className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-50 transition-colors"
                        >
                          {ovBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                          Publish Verified Official Override
                        </button>
                        {ovFeedback && (
                          <p className="text-xs text-emerald-700 dark:text-emerald-400">{ovFeedback}</p>
                        )}
                      </form>
                    ) : (
                      <div className="text-xs text-slate-600 dark:text-slate-400 space-y-2">
                        <p>
                          Verified district overrides are managed by platform Admins via Firestore role-based rules. Published official records automatically hydrate all 7 workspaces.
                        </p>
                        <p className="font-mono text-slate-800 dark:text-slate-200">
                          Active published overrides: {Object.keys(publishedOverrides).length} / 26 districts
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Submitted Dataset Manifests Audit Table */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Firestore Dataset Provenance Queue ({manifests.length})
                  </div>
                  {manifests.length === 0 ? (
                    <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
                      No dataset manifests submitted yet. Upload a CSV/JSON/GeoJSON file above to log its SHA-256 provenance record.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                            <th className="py-2.5 px-4">Source</th>
                            <th className="py-2.5 px-4">Type</th>
                            <th className="py-2.5 px-4">SHA-256</th>
                            <th className="py-2.5 px-4 text-right">Records</th>
                            <th className="py-2.5 px-4">Status</th>
                            {isAdmin && <th className="py-2.5 px-4 text-right">Audit Action</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {manifests.map((m) => (
                            <tr key={m.id}>
                              <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                                {m.sourceName}
                                <span className="block text-[11px] font-normal text-slate-500">
                                  {m.publisher} · {m.referenceYear}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-400">{m.datasetType}</td>
                              <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500">{m.sha256.slice(0, 14)}…</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums">{m.recordCount}</td>
                              <td className="py-2.5 px-4 font-mono text-[11px]">
                                <span
                                  className={
                                    m.validationStatus === 'verified_official'
                                      ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                                      : m.validationStatus === 'rejected'
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }
                                >
                                  {m.validationStatus}
                                </span>
                              </td>
                              {isAdmin && (
                                <td className="py-2.5 px-4 text-right">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={ingestionBusy}
                                      onClick={() => handleReviewManifest(m.id, 'verified_official')}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-[11px]"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      Verify
                                    </button>
                                    <button
                                      type="button"
                                      disabled={ingestionBusy}
                                      onClick={() => handleReviewManifest(m.id, 'rejected')}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-[11px]"
                                    >
                                      <XCircle className="w-3 h-3" />
                                      Reject
                                    </button>
                                  </div>
                                </td>
                              )}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {BLUEPRINT_PARTS.map((bp) => (
              <button
                key={bp.part}
                type="button"
                onClick={() => onNavigate(bp.module)}
                className="text-left p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-700 dark:hover:border-blue-500 transition-colors"
              >
                <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  {bp.part} · {bp.chapters}
                </p>
                <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                  {bp.title}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>

      <Phase6ResearchPanel />
    </div>
  );
};
