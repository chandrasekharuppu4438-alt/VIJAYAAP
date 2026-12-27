import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  Briefcase,
  ChevronDown,
  Cpu,
  Download,
  FileSpreadsheet,
  FileText,
  GitBranch,
  Landmark,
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
  Sun,
  Target,
  X,
} from 'lucide-react';
import { AP_DISTRICTS } from './data/apDistricts';
import { useFirebase } from './contexts/FirebaseContext';
import { GisProvider } from './contexts/GisContext';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS, formatInr, formatInrCrore } from './utils/analytics';
import { CommandPalette } from './components/CommandPalette';
import { useDataQualityScorecard } from './hooks/useDataQualityScorecard';
import type { ActiveModule, DeiWeights } from './types/economic';

const ExecutiveDashboard = lazy(() =>
  import('./components/ExecutiveDashboard').then((m) => ({ default: m.ExecutiveDashboard }))
);
const GisSpatialModule = lazy(() =>
  import('./components/GisSpatialModule').then((m) => ({ default: m.GisSpatialModule }))
);
const LivestockCrosswalkModule = lazy(() =>
  import('./components/LivestockCrosswalkModule').then((m) => ({ default: m.LivestockCrosswalkModule }))
);
const DigitalTwinModule = lazy(() =>
  import('./components/DigitalTwinModule').then((m) => ({ default: m.DigitalTwinModule }))
);
const InvestmentMonteCarloModule = lazy(() =>
  import('./components/InvestmentMonteCarloModule').then((m) => ({ default: m.InvestmentMonteCarloModule }))
);
const MlXaiRiskModule = lazy(() =>
  import('./components/MlXaiRiskModule').then((m) => ({ default: m.MlXaiRiskModule }))
);
const PolicyAiResearchModule = lazy(() =>
  import('./components/PolicyAiResearchModule').then((m) => ({ default: m.PolicyAiResearchModule }))
);
const EnterpriseBiExportModule = lazy(() =>
  import('./components/EnterpriseBiExportModule').then((m) => ({
    default: m.EnterpriseBiExportModule,
  }))
);
const DistrictComparisonModule = lazy(() =>
  import('./components/DistrictComparisonModule').then((m) => ({
    default: m.DistrictComparisonModule,
  }))
);
const CapitalOptimizerModule = lazy(() =>
  import('./components/CapitalOptimizerModule').then((m) => ({
    default: m.CapitalOptimizerModule,
  }))
);
const ShockStressLabModule = lazy(() =>
  import('./components/ShockStressLabModule').then((m) => ({
    default: m.ShockStressLabModule,
  }))
);
const PolicyIncentiveLabModule = lazy(() =>
  import('./components/PolicyIncentiveLabModule').then((m) => ({
    default: m.PolicyIncentiveLabModule,
  }))
);

interface NavItem {
  id: ActiveModule;
  label: string;
  group: 'Intelligence Core' | 'Simulation & Finance' | 'Governance & AI';
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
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
];

const MODULE_TITLES: Record<ActiveModule, string> = {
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
};

const VALID_MODULE_IDS = new Set<ActiveModule>(NAV_ITEMS.map((item) => item.id));
const VALID_BASE_DISTRICT_IDS = new Set<string>(AP_DISTRICTS.map((d) => d.id));

function readInitialUrlState(): { module: ActiveModule; district: string } {
  if (typeof window === 'undefined') {
    return { module: 'executive', district: 'visakhapatnam' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawMod = params.get('module') as ActiveModule | null;
  const rawDist = params.get('district');
  return {
    module: rawMod && VALID_MODULE_IDS.has(rawMod) ? rawMod : 'executive',
    district: rawDist && VALID_BASE_DISTRICT_IDS.has(rawDist) ? rawDist : 'visakhapatnam',
  };
}

export default function App() {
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
  const initialUrl = useMemo(() => readInitialUrlState(), []);
  const [activeModule, setActiveModule] = useState<ActiveModule>(initialUrl.module);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>(initialUrl.district);
  const [deiWeights, setDeiWeights] = useState<DeiWeights>(DEFAULT_DEI_WEIGHTS);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusyLabel, setExportBusyLabel] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [showQualityDetails, setShowQualityDetails] = useState(false);
  const { scorecard, isLive: isScorecardLive } = useDataQualityScorecard();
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
      // ignore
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
      // ignore history errors in sandboxed iframes
    }
  }, [activeModule, selectedDistrictId]);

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

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape' && presentationMode && !commandPaletteOpen) {
        setPresentationMode(false);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [presentationMode, commandPaletteOpen]);

  const hydratedDistricts = useMemo(() => {
    const overrideIds = Object.keys(publishedOverrides);
    if (overrideIds.length === 0) return AP_DISTRICTS;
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

  const overrideCount = useMemo(
    () => Object.values(publishedOverrides).filter((o) => o.isPublished).length,
    [publishedOverrides]
  );

  const analytics = useMemo(
    () => computeAllDistrictAnalytics(hydratedDistricts, deiWeights),
    [hydratedDistricts, deiWeights]
  );

  const selectedDistrict = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const handleExportDistrictBrief = () => {
    const d = selectedDistrict;
    const content = `# AP Economic Intelligence AI — District Executive Brief
District: ${d.district.name} (${d.district.code})
Region: ${d.district.region} | Headquarters: ${d.district.headquarters} | Mandals: ${d.district.mandals}
Historical Predecessor (13-District Structure): ${d.district.predecessor13}
Reference Period: 2024–25 Calibrated Research Baseline

## 1. Core Economic Performance
- Gross District Domestic Product (Current Prices): ${formatInrCrore(d.district.gddpCurrentCr)}
- Gross District Domestic Product (Constant 2011–12 Prices): ${formatInrCrore(d.district.gddpConstantCr)}
- Per Capita Income: ${formatInr(d.district.perCapitaIncomeRs)}
- Real Annual Growth Rate: +${d.district.realGrowthPct}% (5-Yr CAGR: ${d.district.cagr5YrPct}%)

## 2. District Economic Development Index (DEI)
- Composite DEI Score: ${d.deiScore} / 100 (State Rank #${d.rank} of 26 · ${d.devClass})
- Economic Output: ${d.dimScores.economic} | Agriculture & Livestock: ${d.dimScores.agriculture}
- Industrial Base: ${d.dimScores.industrial} | Human Development: ${d.dimScores.humanDev}
- Infrastructure: ${d.dimScores.infrastructure} | Market & Port Access: ${d.dimScores.marketAccess}

## 3. Sectoral Structure & Risk Profile
- Sectoral GVA Split: Agriculture ${d.district.agricultureSharePct}% · Industry ${d.district.industrySharePct}% · Services ${d.district.servicesSharePct}%
- Economic Diversification Score: ${d.diversificationScore} / 100 (HHI: ${d.hhi})
- Economic Archetype Cluster: ${d.clusterLabel}
- Composite Risk Level: ${d.riskLevel} (${d.compositeRiskScore}/100)
- Strategic Corridor: ${d.district.corridorTag}

---
Methodological Note: Research analytical baseline calibrated to AP Socio-Economic Survey structure; conditional scenarios and scores are decision-support tools and not official government determinations.
`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ap-district-brief-${d.district.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    setExportMenuOpen(false);
  };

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
    } catch (err: unknown) {
      setExportError(err instanceof Error ? err.message : 'Unable to complete document export.');
    } finally {
      setExportBusyLabel(null);
    }
  };

  const navGroups: Array<NavItem['group']> = [
    'Intelligence Core',
    'Simulation & Finance',
    'Governance & AI',
  ];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            setActiveModule('executive');
            setMobileMenuOpen(false);
          }}
          className="text-left text-sm font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap"
        >
          AP Economic Intelligence AI
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
          aria-label="Close navigation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Workspace modules">
        {navGroups.map((group) => (
          <div key={group}>
            <p className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 mb-1.5">
              {group}
            </p>
            <div className="space-y-0.5">
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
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

      {/* Active District Focus Summary */}
      <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-xs shrink-0">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">Active District Context</p>
        <p className="mt-0.5 font-semibold text-slate-900 dark:text-slate-100 truncate">
          {selectedDistrict.district.name}
        </p>
        <p className="mt-0.5 font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
          Rank #{selectedDistrict.rank} · DEI {selectedDistrict.deiScore} · {selectedDistrict.devClass}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex overflow-x-hidden bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Fixed Sidebar */}
      {!presentationMode && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
          {renderSidebarContent()}
        </aside>
      )}

      {/* Mobile Slide-Over Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[82vw] bg-white dark:bg-slate-900 h-full border-r border-slate-200 dark:border-slate-800 z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className={`flex-1 ${presentationMode ? 'lg:pl-0' : 'lg:pl-64'} flex flex-col min-w-0`}>
        {/* Top Workspace Bar */}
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
              <span className="text-slate-500 dark:text-slate-400 hidden sm:inline whitespace-nowrap">
                Andhra Pradesh (26 Districts)
              </span>
              <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {MODULE_TITLES[activeModule]}
              </span>
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="hidden lg:inline-flex items-center gap-2 px-2.5 py-1.5 text-xs text-slate-500 dark:text-slate-400 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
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
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
                  title="Sign out"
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'Signing in...' : 'Sign in'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setPresentationMode((prev) => !prev)}
              className={`hidden lg:inline-flex items-center justify-center p-2 rounded-lg border transition-colors ${
                presentationMode
                  ? 'border-sky-600 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title={presentationMode ? 'Exit Boardroom Presentation Mode (Esc)' : 'Boardroom Presentation Mode'}
              aria-label={presentationMode ? 'Exit Boardroom Presentation Mode' : 'Enter Boardroom Presentation Mode'}
            >
              {presentationMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                disabled={Boolean(exportBusyLabel)}
                onClick={() => setExportMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
              >
                <Download className="w-3.5 h-3.5" />
                {exportBusyLabel ? exportBusyLabel : 'Export'}
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>

              {exportMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setExportMenuOpen(false)}
                  />
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-40 text-xs"
                  >
                    <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Executive &amp; BI Exports
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Focus: {selectedDistrict.district.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(selectedDistrict.district.id)}`,
                          `ap-economic-brief-${selectedDistrict.district.id}.pdf`,
                          'Building PDF...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <FileText className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
                      <div>
                        <p className="font-medium">District Executive Brief (.pdf)</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Formatted KPIs, DEI bars &amp; ETS forecast
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          '/api/v1/export/workbook.xlsx?region=All',
                          'ap-economic-intelligence-all.xlsx',
                          'Building XLSX...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                      <div>
                        <p className="font-medium">Enterprise Workbook (.xlsx)</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          5 formatted sheets + Star Schema facts
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() =>
                        handleServerDownload(
                          '/api/v1/bi/powerbi-template.m',
                          'ap-economic-intelligence-powerbi.m',
                          'Building M...'
                        )
                      }
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <BarChart3 className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
                      <div>
                        <p className="font-medium">Power BI Query &amp; DAX (.m)</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          Live Star Schema connector script
                        </p>
                      </div>
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleExportDistrictBrief}
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>Markdown Brief (.md)</span>
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleCopyShareLink}
                      className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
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
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/30 px-3.5 py-2 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
                <span>Export notice: {exportError}</span>
                <button
                  type="button"
                  onClick={() => setExportError(null)}
                  className="text-red-700 dark:text-red-300 underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Analytical Viewport */}
        <main className="flex-1 min-w-0 overflow-x-hidden p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto space-y-4">
          {/* Global Live Data-Quality & Provenance Strip across all 12 workspaces */}
          <div className="bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/70 rounded-xl px-4 py-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-semibold text-[11px]">
                  ILLUSTRATIVE BASELINE · Ref: 2024–25
                </span>
                <span className="text-slate-700 dark:text-slate-300">
                  Data Quality Score: <strong>{scorecard.overallScore}/100</strong>
                  {isScorecardLive ? ' (Live API)' : ' (Local)'} · Missing Official Datasets:{' '}
                  <strong>{scorecard.missingOfficialDatasetsCount}</strong> · PCI Mismatches:{' '}
                  <strong>{scorecard.pciMismatchedCount}/26</strong> · Mandals:{' '}
                  <strong>{scorecard.totalMandalsReported} vs {scorecard.officialMandalsCount}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowQualityDetails((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-800 dark:text-amber-300 hover:underline"
              >
                {showQualityDetails ? 'Hide Domain Scores' : 'View Domain Scores & Limitations'}
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showQualityDetails ? 'rotate-180' : ''}`} />
              </button>
            </div>
            {showQualityDetails && (
              <div className="mt-2.5 pt-2.5 border-t border-amber-200/80 dark:border-amber-800/60 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                {scorecard.domainProvenance.map((dom) => (
                  <div
                    key={dom.domain}
                    className="rounded-lg bg-white/80 dark:bg-slate-900/70 border border-amber-200/70 dark:border-slate-800 p-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-100 text-[11px]">
                        {dom.domain}
                      </span>
                      <span className="font-mono font-semibold text-amber-800 dark:text-amber-300 text-[11px]">
                        {dom.qualityScore}/100
                      </span>
                    </div>
                    <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                      {dom.classification} · {dom.geographyLevel} · {dom.referenceYear}
                    </p>
                    <p className="mt-1 text-[10px] text-slate-600 dark:text-slate-300">{dom.notes}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <GisProvider selectedDistrictId={selectedDistrictId} onSelectDistrict={setSelectedDistrictId}>
          <Suspense
            fallback={
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-xs text-slate-500 dark:text-slate-400">
                Loading {MODULE_TITLES[activeModule]} workspace...
              </div>
            }
          >
            {activeModule === 'executive' && (
              <ExecutiveDashboard
                analytics={analytics}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
                weights={deiWeights}
                onChangeWeights={setDeiWeights}
                onNavigate={setActiveModule}
              />
            )}

            {activeModule === 'compare' && (
              <DistrictComparisonModule
                analytics={analytics}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
                onNavigate={setActiveModule}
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
                onNavigate={setActiveModule}
              />
            )}

            {activeModule === 'policy-roi' && (
              <PolicyIncentiveLabModule
                analytics={analytics}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
                onNavigate={setActiveModule}
              />
            )}

            {activeModule === 'bi-exports' && (
              <EnterpriseBiExportModule
                analytics={analytics}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={setSelectedDistrictId}
              />
            )}
          </Suspense>
          </GisProvider>
        </main>

        {/* Quiet Institutional Footer */}
        <footer className="border-t border-slate-200 dark:border-slate-800 px-6 py-4 text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            AP Economic Intelligence AI · Firebase Firestore Cloud Layer · 50-Chapter Research Platform
          </span>
          <span>
            {shareCopied
              ? 'Shareable workspace link copied to clipboard'
              : overrideCount > 0
              ? `${overrideCount} verified official Firestore district override${overrideCount > 1 ? 's' : ''} active · Conditional scenarios are not official forecasts`
              : 'Calibrated 2024–25 analytical baseline · Conditional scenarios are not official government forecasts'}
          </span>
        </footer>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        modules={NAV_ITEMS.map((n) => ({ id: n.id, label: n.label, group: n.group }))}
        analytics={analytics}
        selectedDistrictId={selectedDistrictId}
        onNavigateModule={(mod) => setActiveModule(mod)}
        onSelectDistrict={(distId) => setSelectedDistrictId(distId)}
        onDownloadPdf={(distId) =>
          handleServerDownload(
            `/api/v1/export/brief.pdf?districtId=${encodeURIComponent(distId)}`,
            `ap-economic-brief-${distId}.pdf`,
            'Building PDF...'
          )
        }
        onDownloadExcel={() =>
          handleServerDownload(
            '/api/v1/export/workbook.xlsx?region=All',
            'ap-economic-intelligence-all.xlsx',
            'Building XLSX...'
          )
        }
        onCopyShareLink={handleCopyShareLink}
        presentationMode={presentationMode}
        onTogglePresentationMode={() => setPresentationMode((prev) => !prev)}
      />
    </div>
  );
}
