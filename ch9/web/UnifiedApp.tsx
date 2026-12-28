import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  ChevronDown,
  Compass,
  Cpu,
  Database,
  Download,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Landmark,
  Layers,
  Link2,
  LogIn,
  LogOut,
  Map as MapIcon,
  Maximize2,
  Menu,
  Minimize2,
  Moon,
  Scale,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  Target,
  TrendingUp,
  X,
} from 'lucide-react';
import { AP_DISTRICTS } from '../../src/data/apDistricts';
import { useFirebase } from '../../src/contexts/FirebaseContext';
import {
  computeAllDistrictAnalytics,
  DEFAULT_DEI_WEIGHTS,
} from '../../src/utils/analytics';
import { CommandPalette } from '../../src/components/CommandPalette';
import { ErrorBoundary } from '../../src/components/ErrorBoundary';
import type { ActiveModule, DeiWeights } from '../../src/types/economic';

// Preserved 12 Original Workspaces (lazy-loaded verbatim from frozen src/components/*)
const ExecutiveDashboard = lazy(() =>
  import('../../src/components/ExecutiveDashboard').then((m) => ({ default: m.ExecutiveDashboard }))
);
const DistrictComparisonModule = lazy(() =>
  import('../../src/components/DistrictComparisonModule').then((m) => ({
    default: m.DistrictComparisonModule,
  }))
);
const GisSpatialModule = lazy(() =>
  import('../../src/components/GisSpatialModule').then((m) => ({ default: m.GisSpatialModule }))
);
const LivestockCrosswalkModule = lazy(() =>
  import('../../src/components/LivestockCrosswalkModule').then((m) => ({
    default: m.LivestockCrosswalkModule,
  }))
);
const DigitalTwinModule = lazy(() =>
  import('../../src/components/DigitalTwinModule').then((m) => ({ default: m.DigitalTwinModule }))
);
const InvestmentMonteCarloModule = lazy(() =>
  import('../../src/components/InvestmentMonteCarloModule').then((m) => ({
    default: m.InvestmentMonteCarloModule,
  }))
);
const CapitalOptimizerModule = lazy(() =>
  import('../../src/components/CapitalOptimizerModule').then((m) => ({
    default: m.CapitalOptimizerModule,
  }))
);
const ShockStressLabModule = lazy(() =>
  import('../../src/components/ShockStressLabModule').then((m) => ({
    default: m.ShockStressLabModule,
  }))
);
const MlXaiRiskModule = lazy(() =>
  import('../../src/components/MlXaiRiskModule').then((m) => ({ default: m.MlXaiRiskModule }))
);
const PolicyAiResearchModule = lazy(() =>
  import('../../src/components/PolicyAiResearchModule').then((m) => ({
    default: m.PolicyAiResearchModule,
  }))
);
const PolicyIncentiveLabModule = lazy(() =>
  import('../../src/components/PolicyIncentiveLabModule').then((m) => ({
    default: m.PolicyIncentiveLabModule,
  }))
);
const EnterpriseBiExportModule = lazy(() =>
  import('../../src/components/EnterpriseBiExportModule').then((m) => ({
    default: m.EnterpriseBiExportModule,
  }))
);

// Integrated 7 Chapter 6–8 Official-Data & Decision-Support Views (lazy-loaded)
const AdvancedDistrictIntelligenceView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.AdvancedDistrictIntelligenceView,
  }))
);
const UnifiedInvestmentPriorityView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedInvestmentPriorityView,
  }))
);
const UnifiedHistoricalHarmonizationView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedHistoricalHarmonizationView,
  }))
);
const UnifiedAdvancedScenariosView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedAdvancedScenariosView,
  }))
);
const UnifiedFiscalSectorView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedFiscalSectorView,
  }))
);
const UnifiedAgenticAiDecisionView = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedAgenticAiDecisionView,
  }))
);
const UnifiedVision2047View = lazy(() =>
  import('./components/UnifiedEnterpriseViews').then((m) => ({
    default: m.UnifiedVision2047View,
  }))
);

export type UnifiedModuleId =
  | ActiveModule
  | 'v2-district-intel'
  | 'v2-investment-priority'
  | 'v2-historical-harmonization'
  | 'v2-advanced-scenarios'
  | 'v2-fiscal-sector'
  | 'v2-agentic-ai'
  | 'v2-vision-2047';

type NavGroup =
  | 'Intelligence Core'
  | 'Simulation & Finance'
  | 'Governance & AI'
  | 'Official 26-District Suite';

interface UnifiedNavItem {
  id: UnifiedModuleId;
  label: string;
  group: NavGroup;
  icon: React.FC<{ className?: string }>;
}

const UNIFIED_NAV_ITEMS: UnifiedNavItem[] = [
  // Preserved Original 12 Workspaces
  { id: 'executive', label: 'Executive Power BI', group: 'Intelligence Core', icon: BarChart3 },
  { id: 'compare', label: 'District Comparator', group: 'Intelligence Core', icon: Scale },
  { id: 'gis', label: 'GIS & Spatial Map', group: 'Intelligence Core', icon: MapIcon },
  { id: 'livestock', label: 'Livestock & Crosswalk', group: 'Intelligence Core', icon: GitBranch },
  { id: 'digital-twin', label: '2047 Digital Twin', group: 'Simulation & Finance', icon: Activity },
  { id: 'investment', label: 'Investment & Monte Carlo', group: 'Simulation & Finance', icon: Briefcase },
  { id: 'capital-optimizer', label: 'Capital Optimizer', group: 'Simulation & Finance', icon: Target },
  { id: 'stress-lab', label: 'Shock Stress Lab', group: 'Simulation & Finance', icon: ShieldAlert },
  { id: 'ml-risk', label: 'ML Lab, SHAP & Risk', group: 'Governance & AI', icon: Cpu },
  { id: 'policy-ai', label: 'Policy & AI Research', group: 'Governance & AI', icon: BookOpen },
  { id: 'policy-roi', label: 'Policy ROI & Corridors', group: 'Governance & AI', icon: Landmark },
  { id: 'bi-exports', label: 'BI, Exports & Batch', group: 'Governance & AI', icon: FileSpreadsheet },
  // 7 Organized Official-Data & Decision-Support Views (No Duplicate Dashboards)
  { id: 'v2-district-intel', label: 'Advanced District Intelligence', group: 'Official 26-District Suite', icon: Database },
  { id: 'v2-investment-priority', label: 'Investment Prioritization', group: 'Official 26-District Suite', icon: Layers },
  { id: 'v2-historical-harmonization', label: 'Historical Data Harmonization', group: 'Official 26-District Suite', icon: Compass },
  { id: 'v2-advanced-scenarios', label: 'Advanced Economic Scenarios', group: 'Official 26-District Suite', icon: Sliders },
  { id: 'v2-fiscal-sector', label: 'Integrated Fiscal & Sector', group: 'Official 26-District Suite', icon: Building2 },
  { id: 'v2-agentic-ai', label: 'Agentic AI Decision Support', group: 'Official 26-District Suite', icon: Cpu },
  { id: 'v2-vision-2047', label: 'Vision 2047 Intelligence', group: 'Official 26-District Suite', icon: TrendingUp },
];

const UNIFIED_TITLES: Record<UnifiedModuleId, string> = {
  executive: 'Executive Power BI',
  compare: 'Head-to-Head District Comparison Studio',
  gis: 'GIS & Spatial Intelligence',
  livestock: 'Livestock Census & Crosswalk',
  'digital-twin': 'Forecasting & 2047 Digital Twin',
  investment: 'Investment & Monte Carlo',
  'capital-optimizer': 'Statewide Capital Allocation & Pareto Frontier',
  'stress-lab': 'Macro-Shock & Spatial Resilience Stress Lab',
  'ml-risk': 'ML Lab, SHAP, Spatial GCN & Risk',
  'policy-ai': 'Policy Intelligence & AI Research',
  'policy-roi': 'Policy Incentive ROI & Industrial Corridors',
  'bi-exports': 'BI Semantic Feeds, Exports & Batch Studio',
  'v2-district-intel': 'Advanced District Intelligence (Official FY 2023–24 & GIS)',
  'v2-investment-priority': 'Investment Prioritization & 26×7 Sector Matrix',
  'v2-historical-harmonization': 'Historical Data Harmonization (13-Dist & 679/688 Mandals)',
  'v2-advanced-scenarios': 'Advanced Economic Scenarios (2034 & 2047)',
  'v2-fiscal-sector': 'Integrated Fiscal & Sector Development Analysis',
  'v2-agentic-ai': 'Governed Agentic AI Decision Support',
  'v2-vision-2047': 'Vision 2047 Long-Horizon Intelligence & Risk',
};

const VALID_UNIFIED_IDS = new Set<UnifiedModuleId>(UNIFIED_NAV_ITEMS.map((i) => i.id));
const VALID_DISTRICT_IDS = new Set<string>(AP_DISTRICTS.map((d) => d.id));

function readInitialUrl(): { module: UnifiedModuleId; district: string } {
  if (typeof window === 'undefined') {
    return { module: 'executive', district: 'visakhapatnam' };
  }
  const params = new URLSearchParams(window.location.search);
  const mod = params.get('module') as UnifiedModuleId | null;
  const dist = params.get('district');
  return {
    module: mod && VALID_UNIFIED_IDS.has(mod) ? mod : 'executive',
    district: dist && VALID_DISTRICT_IDS.has(dist) ? dist : 'visakhapatnam',
  };
}

export default function UnifiedApp() {
  const {
    user,
    profile,
    isAdmin,
    authBusy,
    authError,
    publishedOverrides,
    signInWithGoogle,
    signOutUser,
  } = useFirebase();

  const initial = useMemo(() => readInitialUrl(), []);
  const [activeModule, setActiveModule] = useState<UnifiedModuleId>(initial.module);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(initial.district);
  const [deiWeights, setDeiWeights] = useState<DeiWeights>(DEFAULT_DEI_WEIGHTS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusyLabel, setExportBusyLabel] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('ap_econ_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('ap_econ_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage restrictions
    }
  }, [darkMode]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('module', activeModule);
      url.searchParams.set('district', selectedDistrictId);
      window.history.replaceState({}, '', `${url.pathname}?${url.searchParams.toString()}`);
    } catch {
      // ignore sandbox history errors
    }
  }, [activeModule, selectedDistrictId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((p) => !p);
      } else if (e.key === 'Escape' && presentationMode && !commandPaletteOpen) {
        setPresentationMode(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presentationMode, commandPaletteOpen]);

  const hydratedDistricts = useMemo(() => {
    const ids = Object.keys(publishedOverrides);
    if (ids.length === 0) return AP_DISTRICTS;
    return AP_DISTRICTS.map((d) => {
      const ov = publishedOverrides[d.id];
      if (!ov || !ov.isPublished) return d;
      return {
        ...d,
        gddpCurrentCr: ov.gddpCurrentCr,
        nddpCurrentCr: ov.nddpCurrentCr,
        perCapitaIncomeRs: ov.perCapitaIncomeRs,
        populationLakhs: ov.populationLakhs,
        mandals: ov.mandals,
        agricultureSharePct: ov.agricultureSharePct,
        industrySharePct: ov.industrySharePct,
        servicesSharePct: ov.servicesSharePct,
        dataQualityScore: 99,
      };
    });
  }, [publishedOverrides]);

  const analytics = useMemo(
    () => computeAllDistrictAnalytics(hydratedDistricts, deiWeights),
    [hydratedDistricts, deiWeights]
  );

  const selectedDistrict = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const handleServerDownload = async (endpoint: string, fallbackFilename: string, label: string) => {
    setExportMenuOpen(false);
    setExportError(null);
    setExportBusyLabel(label);
    try {
      const resp = await fetch(endpoint);
      if (!resp.ok) {
        const errPayload = (await resp.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errPayload?.error || `Export failed (HTTP ${resp.status})`);
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fallbackFilename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Unable to complete document export.');
    } finally {
      setExportBusyLabel(null);
    }
  };

  const handleCopyShareLink = () => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('module', activeModule);
      url.searchParams.set('district', selectedDistrictId);
      navigator.clipboard?.writeText(url.toString());
      setShareCopied(true);
      setExportMenuOpen(false);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const navGroups: NavGroup[] = [
    'Intelligence Core',
    'Simulation & Finance',
    'Governance & AI',
    'Official 26-District Suite',
  ];

  const renderSidebar = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveModule('executive');
            setMobileMenuOpen(false);
          }}
          className="text-left text-base font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap"
        >
          VIJAYAAP
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Unified workspace modules">
        {navGroups.map((group) => (
          <div key={group}>
            <p className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 mb-1.5">
              {group}
            </p>
            <div className="space-y-0.5">
              {UNIFIED_NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                const active = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveModule(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-blue-700 text-white'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs shrink-0 space-y-2">
        <div className="md:hidden">
          <label
            htmlFor="unified-mobile-district"
            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Select AP District
          </label>
          <select
            id="unified-mobile-district"
            value={selectedDistrictId}
            onChange={(e) => {
              setSelectedDistrictId(e.target.value);
              setMobileMenuOpen(false);
            }}
            className="w-full px-2.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
          >
            {hydratedDistricts.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Active District Context</p>
          <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
            {selectedDistrict.district.name}
          </p>
          <p className="mt-0.5 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
            Rank #{selectedDistrict.rank} · DEI {selectedDistrict.deiScore} · 26 Districts
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {!presentationMode && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
          {renderSidebar()}
        </aside>
      )}

      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-64 max-w-[82vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10">
            {renderSidebar()}
          </aside>
        </div>
      )}

      <div className={`flex-1 ${presentationMode ? 'lg:pl-0' : 'lg:pl-64'} flex flex-col min-w-0`}>
        <header className="sticky top-0 z-20 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 hidden sm:inline whitespace-nowrap">
                VIJAYAAP
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {UNIFIED_TITLES[activeModule]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden lg:inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:text-slate-900 dark:hover:text-slate-100 whitespace-nowrap shrink-0"
              aria-label="Open quick command search"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Quick jump</span>
              <span className="font-mono text-[10px] text-slate-400">⌘K</span>
            </button>

            <select
              aria-label="Global district switcher"
              value={selectedDistrictId}
              onChange={(e) => setSelectedDistrictId(e.target.value)}
              className="hidden md:block px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 max-w-[180px]"
            >
              {hydratedDistricts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            {user ? (
              <div className="flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs">
                <div className="hidden sm:flex items-center gap-1.5">
                  {isAdmin && <ShieldCheck className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0" />}
                  <span className="font-medium text-slate-800 dark:text-slate-200 max-w-[120px] truncate">
                    {profile?.displayName || user.displayName || user.email}
                  </span>
                  <span className="font-mono text-[10px] uppercase text-slate-500 dark:text-slate-400">
                    {isAdmin ? 'Admin' : 'Analyst'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  disabled={authBusy}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Signing in...' : 'Sign in'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setPresentationMode((p) => !p)}
              className="hidden lg:inline-flex items-center justify-center p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label="Toggle presentation mode"
            >
              {presentationMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((p) => !p)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                disabled={Boolean(exportBusyLabel)}
                onClick={() => setExportMenuOpen((p) => !p)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                {exportBusyLabel || 'Export'}
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>

              {exportMenuOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setExportMenuOpen(false)} />
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-40 text-xs"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(selectedDistrict.district.id)}`,
                          `vijayaap-district-brief-${selectedDistrict.district.id}.pdf`,
                          'Building PDF...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                      <span>District Executive Brief (.pdf)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          '/api/v1/export/workbook.xlsx?region=All',
                          'vijayaap-executive-workbook-all.xlsx',
                          'Building XLSX...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <span>Enterprise Workbook (.xlsx)</span>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          '/api/v2/export/csv',
                          'vijayaap_unified_rc9_26_districts.csv',
                          'Exporting CSV...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Database className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0" />
                      <span>Unified Verified 26-District CSV</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          '/api/v2/export/markdown',
                          'vijayaap_unified_rc9_executive_brief.md',
                          'Exporting Brief...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Unified Official Brief (.md)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleCopyShareLink}
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Link2 className="w-4 h-4 shrink-0" />
                      <span>{shareCopied ? 'Shareable Link Copied' : 'Copy Shareable View Link'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {(authError || exportError) && (
          <div className="px-4 sm:px-6 lg:px-8 pt-3 max-w-[1440px] w-full mx-auto space-y-2">
            {authError && (
              <div className="rounded-lg border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-3.5 py-2 text-xs text-amber-800 dark:text-amber-200">
                Authentication notice: {authError}
              </div>
            )}
            {exportError && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-800 dark:text-red-200">
                Export notice: {exportError}
              </div>
            )}
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <ErrorBoundary key={activeModule}>
            <Suspense
              fallback={
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-xs text-slate-500 dark:text-slate-400">
                  Loading {UNIFIED_TITLES[activeModule]}...
                </div>
              }
            >
              {/* Preserved Original 12 Workspaces */}
              {activeModule === 'executive' && (
                <ExecutiveDashboard
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  weights={deiWeights}
                  onChangeWeights={setDeiWeights}
                  onNavigate={(m) => setActiveModule(m)}
                />
              )}
              {activeModule === 'compare' && (
                <DistrictComparisonModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  onNavigate={(m) => setActiveModule(m)}
                />
              )}
              {activeModule === 'gis' && (
                <GisSpatialModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}
              {activeModule === 'livestock' && (
                <LivestockCrosswalkModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}
              {activeModule === 'digital-twin' && (
                <DigitalTwinModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}
              {activeModule === 'investment' && (
                <InvestmentMonteCarloModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}
              {activeModule === 'capital-optimizer' && (
                <CapitalOptimizerModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  onOpenDigitalTwin={(distId) => {
                    setSelectedDistrictId(distId);
                    setActiveModule('digital-twin');
                  }}
                />
              )}
              {activeModule === 'stress-lab' && (
                <ShockStressLabModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  onOpenCapitalOptimizer={() => setActiveModule('capital-optimizer')}
                />
              )}
              {activeModule === 'ml-risk' && (
                <MlXaiRiskModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}
              {activeModule === 'policy-ai' && (
                <PolicyAiResearchModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  onNavigate={(m) => setActiveModule(m)}
                />
              )}
              {activeModule === 'policy-roi' && (
                <PolicyIncentiveLabModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  onNavigate={(m) => setActiveModule(m)}
                />
              )}
              {activeModule === 'bi-exports' && (
                <EnterpriseBiExportModule
                  analytics={analytics}
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                />
              )}

              {/* 7 Organized Official-Data & Decision-Support Views */}
              {activeModule === 'v2-district-intel' && (
                <AdvancedDistrictIntelligenceView
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  originalAnalytics={analytics}
                />
              )}
              {activeModule === 'v2-investment-priority' && (
                <UnifiedInvestmentPriorityView
                  selectedDistrictId={selectedDistrictId}
                  onSelectDistrict={setSelectedDistrictId}
                  originalAnalytics={analytics}
                />
              )}
              {activeModule === 'v2-historical-harmonization' && (
                <UnifiedHistoricalHarmonizationView />
              )}
              {activeModule === 'v2-advanced-scenarios' && <UnifiedAdvancedScenariosView />}
              {activeModule === 'v2-fiscal-sector' && <UnifiedFiscalSectorView />}
              {activeModule === 'v2-agentic-ai' && (
                <UnifiedAgenticAiDecisionView selectedDistrictId={selectedDistrictId} />
              )}
              {activeModule === 'v2-vision-2047' && <UnifiedVision2047View />}
            </Suspense>
          </ErrorBoundary>
        </main>

        <footer className="border-t border-slate-200 dark:border-slate-800 px-6 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            VIJAYAAP Unified Enterprise Release Candidate · 12 Preserved Workspaces + 7 Official 26-District Views
          </span>
          <span>
            Snapshot v6.0.0 Verified · Official Observations, Calibrated Baselines &amp; Conditional Scenarios Strictly Separated
          </span>
        </footer>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        modules={UNIFIED_NAV_ITEMS.filter((n) => !n.id.startsWith('v2-')).map((n) => ({
          id: n.id as ActiveModule,
          label: n.label,
          group: n.group,
        }))}
        analytics={analytics}
        selectedDistrictId={selectedDistrictId}
        onNavigateModule={(mod) => setActiveModule(mod)}
        onSelectDistrict={(distId) => setSelectedDistrictId(distId)}
        onDownloadPdf={(distId) =>
          handleServerDownload(
            `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(distId)}`,
            `vijayaap-district-brief-${distId}.pdf`,
            'Building PDF...'
          )
        }
        onDownloadExcel={() =>
          handleServerDownload(
            '/api/v1/export/workbook.xlsx?region=All',
            'vijayaap-executive-workbook-all.xlsx',
            'Building XLSX...'
          )
        }
        onCopyShareLink={handleCopyShareLink}
        presentationMode={presentationMode}
        onTogglePresentationMode={() => setPresentationMode((p) => !p)}
      />
    </div>
  );
}
