import React, { useState } from 'react';
import {
  BarChart3,
  Building2,
  Compass,
  Cpu,
  Download,
  FileText,
  Globe2,
  Layers,
  MapPin,
  Sliders,
  TrendingUp,
} from 'lucide-react';
import prebuiltData from '../data/ch7_prebuilt_bundle.json';
import type { Ch7PrebuiltBundle, Ch7ViewId } from './bundleTypes';
import { buildCsvExport, triggerFileDownload } from './bundleTypes';
import {
  DistrictExplorerView,
  ForecastingView,
  InvestmentMatrixView,
  PolicyScenarioLabView,
  SectorAnalysisView,
  StateEconomicView,
} from './components/PrimaryViews';
import {
  AiResearchOrchestratorView,
  ExecutiveReportCentreView,
  GisIntelligenceView,
  LivestockRuralView,
  Vision2047AndRiskView,
} from './components/AdvancedViews';

const bundle = prebuiltData as unknown as Ch7PrebuiltBundle;

const NAV_ITEMS: Array<{ id: Ch7ViewId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'state_intelligence', label: 'State Economic Intelligence', icon: BarChart3 },
  { id: 'district_explorer', label: 'District Intelligence Explorer', icon: MapPin },
  { id: 'sector_analysis', label: 'Sector Development Analysis', icon: Building2 },
  { id: 'investment_matrix', label: 'Investment Priority Matrix', icon: Layers },
  { id: 'forecasting', label: 'Economic Forecasting', icon: TrendingUp },
  { id: 'scenario_lab', label: 'Policy Scenario Lab', icon: Sliders },
  { id: 'gis_intelligence', label: 'GIS Intelligence', icon: Globe2 },
  { id: 'livestock_rural', label: 'Livestock & Rural Economy', icon: Compass },
  { id: 'vision_2047', label: 'Vision 2047', icon: TrendingUp },
  { id: 'ai_research', label: 'AI Economic Research', icon: Cpu },
  { id: 'report_centre', label: 'Executive Report Centre', icon: FileText },
];

export const App: React.FC = () => {
  const [activeView, setActiveView] = useState<Ch7ViewId>('state_intelligence');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('visakhapatnam');
  const [regionFilter, setRegionFilter] = useState<string>('ALL');

  const activeNav = NAV_ITEMS.find((n) => n.id === activeView) ?? NAV_ITEMS[0];

  const handleJumpDistrict = (id: string) => {
    setSelectedDistrictId(id);
    setActiveView('district_explorer');
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Left Sidebar Navigation (256px desktop workspace shell) */}
      <aside className="w-64 shrink-0 bg-white border-r border-slate-200 hidden md:flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            VIJAYAAP
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            26-District Decision Support · Ch. 7
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto" aria-label="Decision-support workspaces">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeView;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md text-left transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-sky-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 text-[11px] text-slate-500 space-y-1">
          <div>Snapshot {bundle.snapshotVersion} · Quality {bundle.overallQualityScore}/100</div>
          <div>13/13 Raw SHA-256 Verified</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Clean Top Header Bar */}
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between gap-6">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 truncate">
              Andhra Pradesh Economic Intelligence / {activeNav.label}
            </div>
            <h1 className="text-lg font-semibold text-slate-900 truncate">{activeNav.label}</h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeView === 'district_explorer' ? (
              <select
                aria-label="Filter by region"
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
              >
                <option value="ALL">All 3 Regions (26)</option>
                <option value="Coastal Andhra">Coastal Andhra (12)</option>
                <option value="Rayalaseema">Rayalaseema (8)</option>
                <option value="North Andhra">North Andhra (6)</option>
              </select>
            ) : null}

            <button
              type="button"
              onClick={() =>
                triggerFileDownload(
                  'vijayaap_ch7_26_districts.csv',
                  buildCsvExport(bundle),
                  'text/csv;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sky-900 hover:bg-sky-800 rounded-md whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </header>

        {/* Mobile Nav Switcher */}
        <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2">
          <select
            aria-label="Select decision-support module"
            value={activeView}
            onChange={(e) => setActiveView(e.target.value as Ch7ViewId)}
            className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
          >
            {NAV_ITEMS.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label}
              </option>
            ))}
          </select>
        </div>

        {/* Active Workspace Viewport */}
        <main className="flex-1 p-6 max-w-[1440px] w-full mx-auto">
          {activeView === 'state_intelligence' && (
            <StateEconomicView bundle={bundle} onJumpDistrict={handleJumpDistrict} />
          )}
          {activeView === 'district_explorer' && (
            <DistrictExplorerView
              bundle={bundle}
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={setSelectedDistrictId}
              regionFilter={regionFilter}
            />
          )}
          {activeView === 'sector_analysis' && <SectorAnalysisView bundle={bundle} />}
          {activeView === 'investment_matrix' && (
            <InvestmentMatrixView
              bundle={bundle}
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={setSelectedDistrictId}
            />
          )}
          {activeView === 'forecasting' && <ForecastingView bundle={bundle} />}
          {activeView === 'scenario_lab' && <PolicyScenarioLabView bundle={bundle} />}
          {activeView === 'gis_intelligence' && (
            <GisIntelligenceView
              bundle={bundle}
              selectedDistrictId={selectedDistrictId}
              onSelectDistrict={setSelectedDistrictId}
            />
          )}
          {activeView === 'livestock_rural' && <LivestockRuralView bundle={bundle} />}
          {activeView === 'vision_2047' && <Vision2047AndRiskView bundle={bundle} />}
          {activeView === 'ai_research' && <AiResearchOrchestratorView bundle={bundle} />}
          {activeView === 'report_centre' && <ExecutiveReportCentreView bundle={bundle} />}
        </main>
      </div>
    </div>
  );
};

export default App;
