import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  Legend,
  ReferenceLine,
} from 'recharts';
import type { Ch7PrebuiltBundle } from '../bundleTypes';
import { formatCr, formatInr } from '../bundleTypes';
import type { InvestmentSectorId, ScenarioConfigInput } from '../../core/types';
import {
  getDefaultScenarioConfig,
  runInvestmentScenarioModel,
} from '../../engines/scenarioModellingEngine';

// ---------- VIEW 1: STATE ECONOMIC INTELLIGENCE ----------
export const StateEconomicView: React.FC<{
  bundle: Ch7PrebuiltBundle;
  onJumpDistrict: (id: string) => void;
}> = ({ bundle, onJumpDistrict }) => {
  const econ = bundle.economicComparison2023_24;
  const fae = bundle.stateVerified2024_25Fae;
  const top10 = useMemo(
    () =>
      [...bundle.profiles]
        .sort((a, b) => (b.gddp2023_24Cr.value ?? 0) - (a.gddp2023_24Cr.value ?? 0))
        .slice(0, 12)
        .map((p) => ({
          id: p.districtId,
          name: p.districtName.length > 14 ? `${p.districtName.slice(0, 13)}…` : p.districtName,
          fullName: p.districtName,
          gddp: p.gddp2023_24Cr.value ?? 0,
          pci: p.perCapitaGdp2023_24Rs.value ?? 0,
        })),
    [bundle.profiles]
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">FY 2023–24 26-District Total GDDP</div>
          <div className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
            {formatCr(econ.stateTotalGddpCr)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            DES AP Verified · Printed State ₹14,22,094 Cr
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">State Per Capita GDP (2023–24)</div>
          <div className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
            {formatInr(econ.stateAvgPerCapitaRs)}
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            1.24x India Avg ({formatInr(econ.indiaPerCapita2023_24Rs)})
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Spatial Disparity (Top-5 / Bottom-5)</div>
          <div className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
            {econ.top5DistrictSharePct}% / {econ.bottom5DistrictSharePct}%
          </div>
          <div className="text-xs text-slate-500 mt-1.5">
            PCI Ratio {econ.pciMaxToMinRatio}x · Gini {econ.districtPciGini}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs text-slate-500">Verified Data Integrity</div>
          <div className="text-2xl font-bold font-mono-num text-slate-900 mt-1">
            {bundle.overallQualityScore} / 100
          </div>
          <div className="text-xs text-emerald-700 mt-1.5">
            13/13 Raw SHA-256 Verified · Grade A
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Top 12 Districts by Verified FY 2023–24 Nominal GDDP (₹ Cr)
              </h3>
              <p className="text-xs text-slate-500">
                Source: DES Govt. of Andhra Pradesh (INR columns only) · Click bar to inspect district
              </p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={top10} margin={{ top: 8, right: 12, left: 10, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#475569' }} angle={-22} textAnchor="end" height={54} />
                <YAxis tick={{ fontSize: 11, fill: '#475569' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <Tooltip
                  formatter={(value: unknown) => [`₹${Number(value).toLocaleString('en-IN')} Cr`, 'GDDP 2023–24']}
                />
                <Bar
                  dataKey="gddp"
                  fill="#0f4c81"
                  radius={[3, 3, 0, 0]}
                  onClick={(entry) => {
                    if (entry?.id) onJumpDistrict(String(entry.id));
                  }}
                  className="cursor-pointer"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900">Regional Output &amp; Spatial Breakdown</h3>
          <p className="text-xs text-slate-500 mb-4">
            Aggregated across all 26 dissolved EPSG:4326 districts · 679 April-2022 Gazette mandals
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2 font-medium">Region</th>
                  <th className="py-2 font-medium text-right">GDDP (₹ Cr)</th>
                  <th className="py-2 font-medium text-right">Share</th>
                  <th className="py-2 font-medium text-right">Weighted PCI</th>
                  <th className="py-2 font-medium text-right">Density</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {econ.regionalBreakdown.map((r) => (
                  <tr key={r.region} className="hover:bg-slate-50">
                    <td className="py-2.5 font-medium text-slate-900">
                      {r.region}
                      <div className="text-[11px] text-slate-500 font-normal">
                        {r.districtCount} dist · {r.totalMandals2022} mandals
                      </div>
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-slate-900">
                      {r.totalGddp2023_24Cr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-slate-700">
                      {r.stateGddpSharePct}%
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-slate-900">
                      {formatInr(r.weightedPerCapitaRs)}
                    </td>
                    <td className="py-2.5 text-right font-mono-num text-slate-700">
                      ₹{r.economicDensityCrPerSqKm}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-200">
            <div className="text-xs font-semibold text-slate-800 mb-2">
              State Sectoral GVA Benchmarks (FY 2024–25 FAE)
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                <div className="text-slate-500">Services</div>
                <div className="font-mono-num text-base font-semibold text-slate-900 mt-0.5">
                  {fae.servicesSharePct}%
                </div>
                <div className="text-emerald-700 font-mono-num">+{fae.servicesRealGrowthPct}% real</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                <div className="text-slate-500">Agriculture</div>
                <div className="font-mono-num text-base font-semibold text-slate-900 mt-0.5">
                  {fae.agricultureSharePct}%
                </div>
                <div className="text-emerald-700 font-mono-num">+{fae.agricultureRealGrowthPct}% real</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-2.5">
                <div className="text-slate-500">Industry</div>
                <div className="font-mono-num text-base font-semibold text-slate-900 mt-0.5">
                  {fae.industrySharePct}%
                </div>
                <div className="text-emerald-700 font-mono-num">+{fae.industryRealGrowthPct}% real</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------- VIEW 2: DISTRICT INTELLIGENCE EXPLORER & COMPARATOR ----------
export const DistrictExplorerView: React.FC<{
  bundle: Ch7PrebuiltBundle;
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
  regionFilter: string;
}> = ({ bundle, selectedDistrictId, onSelectDistrict, regionFilter }) => {
  const [search, setSearch] = useState('');
  const [compareId, setCompareId] = useState<string>('srikakulam');

  const filtered = useMemo(() => {
    return bundle.profiles.filter((p) => {
      if (regionFilter !== 'ALL' && p.region !== regionFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.districtName.toLowerCase().includes(q) ||
          String(p.lgdDistrictCode).includes(q) ||
          p.developmentTier.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [bundle.profiles, regionFilter, search]);

  const primary = bundle.profiles.find((p) => p.districtId === selectedDistrictId) ?? bundle.profiles[0];
  const secondary = bundle.profiles.find((p) => p.districtId === compareId) ?? bundle.profiles[0];

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              All 26 Districts — Verified Official Economic &amp; Spatial Directory
            </h3>
            <p className="text-xs text-slate-500">
              Showing {filtered.length} of 26 canonical districts · Click any row to inspect or compare
            </p>
          </div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by district name, LGD code, or tier..."
            className="w-full sm:w-72 px-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-700"
          />
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-2 text-left font-medium">District (LGD)</th>
                <th className="px-3 py-2 text-left font-medium">Region</th>
                <th className="px-3 py-2 text-right font-medium">GDDP (₹ Cr)</th>
                <th className="px-3 py-2 text-right font-medium">PCI (₹)</th>
                <th className="px-3 py-2 text-right font-medium">Gap vs AP</th>
                <th className="px-3 py-2 text-right font-medium">Density</th>
                <th className="px-3 py-2 text-right font-medium">Mandals (22/LGD)</th>
                <th className="px-3 py-2 text-left font-medium">Tier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((p) => (
                <tr
                  key={p.districtId}
                  onClick={() => onSelectDistrict(p.districtId)}
                  className={`cursor-pointer transition-colors ${
                    p.districtId === primary.districtId
                      ? 'bg-sky-50 font-medium'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <td className="px-3 py-2 text-slate-900 whitespace-nowrap">
                    {p.districtName}{' '}
                    <span className="font-mono-num text-slate-400">({p.lgdDistrictCode})</span>
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{p.region}</td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-900">
                    {(p.gddp2023_24Cr.value ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-900">
                    {(p.perCapitaGdp2023_24Rs.value ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td
                    className={`px-3 py-2 text-right font-mono-num ${
                      p.pciGapVsStateAvgPct >= 0 ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {p.pciGapVsStateAvgPct >= 0 ? '+' : ''}
                    {p.pciGapVsStateAvgPct}%
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700">
                    ₹{p.economicDensityCrPerSqKm.value}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-num text-slate-700">
                    {p.gazetteMandals2022} / {p.lgdActiveMandals}
                  </td>
                  <td className="px-3 py-2 text-slate-600 whitespace-nowrap">{p.developmentTier}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side-by-Side District Comparator & Verified vs. Unavailable Separation */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Side-by-Side District Comparator &amp; Evidence Separation
            </h3>
            <p className="text-xs text-slate-500">
              Explicitly distinguishes verified DES/LGD/GIS figures from unavailable official datasets and conditional scenarios
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="compare-select" className="text-slate-600 whitespace-nowrap">
              Compare {primary.districtName} with:
            </label>
            <select
              id="compare-select"
              value={compareId}
              onChange={(e) => setCompareId(e.target.value)}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
            >
              {bundle.profiles.map((p) => (
                <option key={p.districtId} value={p.districtId}>
                  {p.districtName} ({p.region})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4">
          {[primary, secondary].map((d, idx) => (
            <div key={`${d.districtId}-${idx}`} className="border border-slate-200 rounded-md p-4 space-y-3">
              <div className="flex items-baseline justify-between border-b border-slate-100 pb-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">{d.districtName}</h4>
                  <div className="text-xs text-slate-500">
                    LGD {d.lgdDistrictCode} · {d.region} · {d.developmentTier}
                  </div>
                </div>
                <div className="text-xs font-mono-num text-slate-600">
                  GDDP #{d.gddpRank} · PCI #{d.pciRank}
                </div>
              </div>

              <dl className="divide-y divide-slate-100 text-xs">
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Verified FY 2023–24 GDDP</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">{formatCr(d.gddp2023_24Cr.value)}</dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Verified Per Capita GDP</dt>
                  <dd className="font-mono-num font-semibold text-slate-900">
                    {formatInr(d.perCapitaGdp2023_24Rs.value)} ({d.pciRatioVsIndia}x India)
                  </dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Geodesic Area / Villages</dt>
                  <dd className="font-mono-num text-slate-800">
                    {d.geoAreaSqKm.value} km² · {d.lgdVillagesCount.toLocaleString('en-IN')} villages
                  </dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Parent 13-District Lineage</dt>
                  <dd className="text-slate-800 text-right">
                    {d.predecessor13Districts.map((x) => x.oldDistrict13Name).join(', ')}
                  </dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">2019 26-Dist Livestock Actual</dt>
                  <dd className="font-mono-num text-amber-700">Unavailable (Parent max {d.livestock.parent13EnvelopeTotalMax.toLocaleString('en-IN')})</dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Audited District CFMS Capex</dt>
                  <dd className="font-mono-num text-amber-700">Unavailable (Pending CFMS)</dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">District Sectoral GVA / PLFS / ASI</dt>
                  <dd className="font-mono-num text-amber-700">Unavailable (State FAE only)</dd>
                </div>
                <div className="py-1.5 flex justify-between">
                  <dt className="text-slate-500">Conditional Baseline 2034 / 2047</dt>
                  <dd className="font-mono-num text-sky-900">
                    {formatCr(d.conditionalForecasts.baseline2034RealCr)} / {formatCr(d.conditionalForecasts.baseline2047RealCr)}
                  </dd>
                </div>
              </dl>

              <div className="pt-2 border-t border-slate-100 text-xs space-y-1">
                <div className="font-semibold text-slate-800">Key Development Gap</div>
                <p className="text-slate-600">{d.developmentGaps[0]}</p>
                <div className="font-semibold text-slate-800 pt-1">Primary Opportunity Signal</div>
                <p className="text-slate-600">{d.investmentOpportunities[0]}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ---------- VIEW 3: SECTOR DEVELOPMENT ANALYSIS ----------
export const SectorAnalysisView: React.FC<{ bundle: Ch7PrebuiltBundle }> = ({ bundle }) => {
  const budgetChart = bundle.stateSectoralAllocations.map((s) => ({
    sector: s.sector.length > 22 ? `${s.sector.slice(0, 21)}…` : s.sector,
    actuals2223: s.actuals2022_23Cr,
    be2425: s.be2024_25Cr,
  }));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900">
            Sector Investment Opportunity Index (Heuristic 10-Factor Score)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Decision-support framework anchored in FY 2024–25 FAE GVA &amp; AP Budget BE · Not an official govt ranking
          </p>
          <div className="space-y-3">
            {bundle.prioritization.sectorRankings.map((s) => (
              <div key={s.sectorId} className="border-b border-slate-100 pb-2.5 last:border-b-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    #{s.rank} {s.sectorName}
                  </span>
                  <span className="font-mono-num font-semibold text-sky-900">
                    {s.sectorOpportunityIndex} / 100
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2 rounded-sm mt-1.5 overflow-hidden">
                  <div
                    className="bg-sky-800 h-2"
                    style={{ width: `${Math.min(100, s.sectorOpportunityIndex)}%` }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  {s.stateBenchmarkMetric} · Reliability {s.dataReliabilityScore}/100 · {s.employmentElasticityJobsPerCr} jobs/₹Cr proxy
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900">
            AP State Sectoral Budget Allocations (FY 2022–23 Actuals vs FY 2024–25 BE)
          </h3>
          <p className="text-xs text-slate-500 mb-4">
            Source: AP Finance Department / PRS Legislative Research (INR Crore)
          </p>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetChart} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                <YAxis type="category" dataKey="sector" width={145} tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: unknown) => [`₹${Number(v).toLocaleString('en-IN')} Cr`]} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="actuals2223" name="2022–23 Actuals" fill="#94a3b8" />
                <Bar dataKey="be2425" name="2024–25 BE" fill="#0f4c81" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 10-Domain Official vs Pending Matrix */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">
          Ten-Domain Official Sectoral Data Coverage Register
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Explicit audit of state-verified vs 26-district pending official government tables
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 pr-3 font-medium">Domain</th>
                <th className="py-2 px-3 font-medium">Official Authority</th>
                <th className="py-2 px-3 font-medium">State Level</th>
                <th className="py-2 px-3 font-medium">26-District Level</th>
                <th className="py-2 pl-3 font-medium">Pending External Indicators</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundle.sectoralDomains10.map((dom) => (
                <tr key={dom.domainCode} className="hover:bg-slate-50">
                  <td className="py-2 pr-3 font-medium text-slate-900 whitespace-nowrap">{dom.domainName}</td>
                  <td className="py-2 px-3 text-slate-600">{dom.officialAuthority}</td>
                  <td className="py-2 px-3 font-mono-num text-emerald-700 whitespace-nowrap">{dom.stateLevelStatus}</td>
                  <td
                    className={`py-2 px-3 font-mono-num whitespace-nowrap ${
                      dom.district26Status === 'VERIFIED_OFFICIAL'
                        ? 'text-emerald-700'
                        : dom.district26Status === 'PARTIAL_VERIFIED'
                        ? 'text-sky-800'
                        : 'text-amber-700'
                    }`}
                  >
                    {dom.district26Status}
                  </td>
                  <td className="py-2 pl-3 text-slate-600">{dom.missingDistrictIndicators[0]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------- VIEW 4: INVESTMENT PRIORITY MATRIX ----------
export const InvestmentMatrixView: React.FC<{
  bundle: Ch7PrebuiltBundle;
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}> = ({ bundle, selectedDistrictId, onSelectDistrict }) => {
  const { prioritization } = bundle;
  const inspected =
    prioritization.districtRankings.find((d) => d.districtId === selectedDistrictId) ??
    prioritization.districtRankings[0];

  const matrixByDistrict = useMemo(() => {
    const map = new Map<string, Record<string, number>>();
    for (const cell of prioritization.districtSectorMatrix) {
      const rec = map.get(cell.districtId) ?? {};
      rec[cell.sectorId] = cell.compositeScore;
      map.set(cell.districtId, rec);
    }
    return map;
  }, [prioritization.districtSectorMatrix]);

  const sectors = prioritization.sectorRankings;

  return (
    <div className="space-y-6">
      <div className="bg-slate-100 border border-slate-300 rounded-lg p-4 text-xs text-slate-700">
        <span className="font-semibold text-slate-900">Methodology Disclosure: </span>
        {prioritization.methodologyHeader.disclaimer}
      </div>

      {/* Explainability Inspector + 10-Factor Weights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Score Explainability Inspector — {inspected.districtName}
              </h3>
              <p className="text-xs text-slate-500">
                Rank #{inspected.priorityRank}/26 · Heuristic Index {inspected.districtInvestmentPriorityIndex}/100 · Risk-Adjusted {inspected.riskAdjustedScore}/100 · {inspected.priorityBand}
              </p>
            </div>
            <select
              aria-label="Select district to inspect investment score"
              value={inspected.districtId}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="border border-slate-300 rounded-md px-2.5 py-1.5 text-xs bg-white"
            >
              {prioritization.districtRankings.map((d) => (
                <option key={d.districtId} value={d.districtId}>
                  #{d.priorityRank} {d.districtName} ({d.districtInvestmentPriorityIndex})
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-600 mt-3">{inspected.explainabilitySummary}</p>

          <div className="overflow-x-auto mt-3">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-left">
                  <th className="py-2 pr-2 font-medium">Criterion</th>
                  <th className="py-2 px-2 font-medium text-right">Weight</th>
                  <th className="py-2 px-2 font-medium text-right">Score</th>
                  <th className="py-2 px-2 font-medium text-right">Contrib.</th>
                  <th className="py-2 pl-2 font-medium hidden xl:table-cell">Evidence Basis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inspected.criterionBreakdown.map((c) => (
                  <tr key={c.criterionId}>
                    <td className="py-1.5 pr-2 font-medium text-slate-800">{c.label}</td>
                    <td className="py-1.5 px-2 text-right font-mono-num text-slate-600">{c.weightPct}%</td>
                    <td className="py-1.5 px-2 text-right font-mono-num text-slate-900">{c.normalizedScore}</td>
                    <td className="py-1.5 px-2 text-right font-mono-num font-semibold text-sky-900">
                      {c.weightedContribution}
                    </td>
                    <td className="py-1.5 pl-2 text-slate-600 hidden xl:table-cell">{c.rawBasis}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900">Five Priority Investment Corridors</h3>
          <p className="text-xs text-slate-500 mb-3">
            Combined GDDP and geodesic density aggregated strictly from verified DES 2023–24 &amp; EPSG:4326 data
          </p>
          <div className="space-y-3">
            {prioritization.priorityCorridors.map((cor) => (
              <div key={cor.corridorId} className="border border-slate-200 rounded-md p-3 text-xs">
                <div className="font-semibold text-slate-900">{cor.corridorName}</div>
                <div className="text-slate-500 mt-0.5">{cor.corridorType}</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 font-mono-num text-slate-800">
                  <span>GDDP: {formatCr(cor.combinedGddp2023_24Cr)} ({cor.stateGddpSharePct}%)</span>
                  <span>PCI: {formatInr(cor.weightedPciRs)}</span>
                  <span>Density: ₹{cor.corridorEconomicDensityCrPerSqKm}/km²</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 26 x 7 District-Sector Matrix */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">
          26 × 7 District-Sector Investment Prioritization Matrix (182 Cells)
        </h3>
        <p className="text-xs text-slate-500 mb-3">
          Heuristic suitability scores (0–100) · Click any district row to inspect full 10-factor attribution above
        </p>
        <div className="overflow-x-auto max-h-96 overflow-y-auto border border-slate-200 rounded-md">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 sticky top-0 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-2.5 py-2 text-left font-medium">Rank &amp; District</th>
                <th className="px-2 py-2 text-right font-medium">Index</th>
                <th className="px-2 py-2 text-right font-medium">Risk-Adj</th>
                {sectors.map((s) => (
                  <th key={s.sectorId} className="px-2 py-2 text-right font-medium whitespace-nowrap">
                    {s.sectorName.split(',')[0].split(' ')[0]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prioritization.districtRankings.map((d) => {
                const rowScores = matrixByDistrict.get(d.districtId) ?? {};
                return (
                  <tr
                    key={d.districtId}
                    onClick={() => onSelectDistrict(d.districtId)}
                    className={`cursor-pointer ${
                      d.districtId === inspected.districtId ? 'bg-sky-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="px-2.5 py-1.5 font-medium text-slate-900 whitespace-nowrap">
                      <span className="font-mono-num text-slate-400 mr-1.5">#{d.priorityRank}</span>
                      {d.districtName}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono-num font-semibold text-slate-900">
                      {d.districtInvestmentPriorityIndex}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono-num text-slate-600">
                      {d.riskAdjustedScore}
                    </td>
                    {sectors.map((s) => {
                      const val = rowScores[s.sectorId] ?? 0;
                      const bg =
                        val >= 70
                          ? 'bg-sky-100 text-sky-950 font-semibold'
                          : val >= 55
                          ? 'bg-slate-100 text-slate-800'
                          : 'text-slate-600';
                      return (
                        <td key={s.sectorId} className={`px-2 py-1.5 text-right font-mono-num ${bg}`}>
                          {val}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------- VIEW 5: ECONOMIC FORECASTING ----------
export const ForecastingView: React.FC<{ bundle: Ch7PrebuiltBundle }> = ({ bundle }) => {
  const { conservative, baseline, optimistic } = bundle.defaultScenarios;
  const chartData = baseline.trajectorySeries.map((pt, i) => ({
    year: pt.year,
    conservative: Math.round((conservative.trajectorySeries[i]?.scenarioOutputRealCr ?? 0) / 100000 * 100) / 100,
    baseline: Math.round((pt.scenarioOutputRealCr / 100000) * 100) / 100,
    optimistic: Math.round((optimistic.trajectorySeries[i]?.scenarioOutputRealCr ?? 0) / 100000 * 100) / 100,
    baseLow: Math.round((pt.lowBoundCr / 100000) * 100) / 100,
    baseHigh: Math.round((pt.highBoundCr / 100000) * 100) / 100,
  }));

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">
          Andhra Pradesh Conditional Real GSDP Trajectories (2024–2047, ₹ Lakh Crore)
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Constant FY 2023–24 prices anchored to ₹14.22 lakh Cr DES baseline · Conditional scenarios with widening uncertainty bounds, not guaranteed forecasts
        </p>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 10, right: 20, left: 10, bottom: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="year" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${v}L`} />
              <Tooltip formatter={(v: unknown) => [`₹${v} Lakh Cr`]} />
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <ReferenceLine x={2034} stroke="#64748b" strokeDasharray="4 4" label={{ value: '2034', fontSize: 11 }} />
              <Area type="monotone" dataKey="optimistic" name="Optimistic (10.2%)" stroke="#0f4c81" fill="#dbeafe" fillOpacity={0.35} />
              <Area type="monotone" dataKey="baseline" name="Baseline (7.8%)" stroke="#0369a1" fill="#bae6fd" fillOpacity={0.45} />
              <Area type="monotone" dataKey="conservative" name="Conservative (6.2%)" stroke="#475569" fill="#e2e8f0" fillOpacity={0.5} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900">
          State Scenario Milestone Matrix (2030–31, 2034 &amp; Vision 2047)
        </h3>
        <div className="overflow-x-auto mt-3">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 text-left">
                <th className="py-2 font-medium">Scenario</th>
                <th className="py-2 text-right font-medium">Assumed Real CAGR</th>
                <th className="py-2 text-right font-medium">2030–31 (₹ Lakh Cr)</th>
                <th className="py-2 text-right font-medium">2046–47 (₹ Lakh Cr)</th>
                <th className="py-2 text-right font-medium">2047 Low–High Band</th>
                <th className="py-2 text-right font-medium">Uncertainty at 2047</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bundle.vision2047StateScenarios.map((s) => (
                <tr key={s.scenario}>
                  <td className="py-2.5 font-semibold text-slate-900">{s.scenario}</td>
                  <td className="py-2.5 text-right font-mono-num">{s.assumedRealCagrPct}%</td>
                  <td className="py-2.5 text-right font-mono-num">₹{s.state2030_31RealGsdpLakhCr} L Cr</td>
                  <td className="py-2.5 text-right font-mono-num font-semibold text-sky-900">
                    ₹{s.state2047RealGsdpLakhCr} L Cr
                  </td>
                  <td className="py-2.5 text-right font-mono-num text-slate-600">
                    ₹{s.state2047RangeLowLakhCr} – ₹{s.state2047RangeHighLakhCr} L Cr
                  </td>
                  <td className="py-2.5 text-right font-mono-num text-amber-700">±{s.uncertaintyBandPctAt2047}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------- VIEW 6: POLICY SCENARIO LAB ----------
export const PolicyScenarioLabView: React.FC<{ bundle: Ch7PrebuiltBundle }> = ({ bundle }) => {
  const [config, setConfig] = useState<ScenarioConfigInput>(() =>
    getDefaultScenarioConfig('Baseline', 'visakhapatnam', 'industrial_manufacturing')
  );

  const targets = useMemo(
    () =>
      bundle.profiles.map((p) => ({
        districtId: p.districtId,
        districtName: p.districtName,
        base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
        region: p.region,
      })),
    [bundle.profiles]
  );

  const result = useMemo(() => runInvestmentScenarioModel(config, targets), [config, targets]);

  const applyPreset = (type: ScenarioConfigInput['scenarioType']) => {
    setConfig((prev) => ({
      ...getDefaultScenarioConfig(type, prev.districtId, prev.sectorId),
      investmentAmountCr: prev.investmentAmountCr,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-xs text-amber-900">
        <span className="font-semibold">Conditional Modelling Guardrail: </span>
        {result.conditionalDisclaimer}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">Configure Investment Scenario</h3>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-md">
              {(['Conservative', 'Baseline', 'Optimistic'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => applyPreset(t)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap ${
                    config.scenarioType === t ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-slate-600 mb-1">Target Geography</label>
              <select
                value={config.districtId}
                onChange={(e) => setConfig({ ...config, districtId: e.target.value })}
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white"
              >
                <option value="all-26">Andhra Pradesh (All 26 Districts)</option>
                {bundle.profiles.map((p) => (
                  <option key={p.districtId} value={p.districtId}>
                    {p.districtName} ({p.region})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-600 mb-1">Target Sector</label>
              <select
                value={config.sectorId}
                onChange={(e) =>
                  setConfig({ ...config, sectorId: e.target.value as InvestmentSectorId })
                }
                className="w-full border border-slate-300 rounded-md px-2.5 py-1.5 bg-white"
              >
                {bundle.prioritization.sectorRankings.map((s) => (
                  <option key={s.sectorId} value={s.sectorId}>
                    {s.sectorName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between">
                <span className="text-slate-600">Total Investment Outlay</span>
                <span className="font-mono-num font-semibold text-slate-900">
                  {formatCr(config.investmentAmountCr)}
                </span>
              </div>
              <input
                type="range"
                min={500}
                max={150000}
                step={500}
                value={config.investmentAmountCr}
                onChange={(e) => setConfig({ ...config, investmentAmountCr: Number(e.target.value) })}
                className="w-full mt-1"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Public Share</span>
                  <span className="font-mono-num font-semibold">{config.publicCapitalSharePct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={config.publicCapitalSharePct}
                  onChange={(e) => {
                    const pub = Number(e.target.value);
                    setConfig({ ...config, publicCapitalSharePct: pub, privateCapitalSharePct: 100 - pub });
                  }}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Horizon (Years)</span>
                  <span className="font-mono-num font-semibold">{config.implementationPeriodYears} yrs</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={12}
                  step={1}
                  value={config.implementationPeriodYears}
                  onChange={(e) => setConfig({ ...config, implementationPeriodYears: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Base Real Growth</span>
                  <span className="font-mono-num font-semibold">{config.baseRealGrowthRatePct}%</span>
                </div>
                <input
                  type="range"
                  min={3.5}
                  max={12.5}
                  step={0.1}
                  value={config.baseRealGrowthRatePct}
                  onChange={(e) => setConfig({ ...config, baseRealGrowthRatePct: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Productivity Mult.</span>
                  <span className="font-mono-num font-semibold">{config.productivityMultiplier}x</span>
                </div>
                <input
                  type="range"
                  min={0.7}
                  max={1.8}
                  step={0.05}
                  value={config.productivityMultiplier}
                  onChange={(e) => setConfig({ ...config, productivityMultiplier: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Jobs per ₹ Cr</span>
                  <span className="font-mono-num font-semibold">{config.employmentJobsPerCr}</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  step={1}
                  value={config.employmentJobsPerCr}
                  onChange={(e) => setConfig({ ...config, employmentJobsPerCr: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </div>
              <div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Policy Incentive</span>
                  <span className="font-mono-num font-semibold">{config.policyIncentiveSubsidyPct}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={30}
                  step={1}
                  value={config.policyIncentiveSubsidyPct}
                  onChange={(e) => setConfig({ ...config, policyIncentiveSubsidyPct: Number(e.target.value) })}
                  className="w-full mt-1"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Outputs Panel */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Conditional 2034 Output</div>
              <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                {formatCr(result.projection2034.projectedOutputRealCr)}
              </div>
              <div className="text-xs text-emerald-700 font-mono-num mt-1">
                +{formatCr(result.projection2034.incrementalContributionCr)} incremental
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ±{result.projection2034.uncertaintyPct}% uncertainty band
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Conditional 2047 Output</div>
              <div className="text-lg font-bold font-mono-num text-sky-900 mt-1">
                {formatCr(result.projection2047.projectedOutputRealCr)}
              </div>
              <div className="text-xs text-emerald-700 font-mono-num mt-1">
                +{formatCr(result.projection2047.incrementalContributionCr)} incremental
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ±{result.projection2047.uncertaintyPct}% uncertainty band
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <div className="text-xs text-slate-500">Indicative Employment</div>
              <div className="text-lg font-bold font-mono-num text-slate-900 mt-1">
                {result.indicativeEmploymentPotential.totalIndicativeJobs.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-slate-600 font-mono-num mt-1">
                {result.indicativeEmploymentPotential.directJobs.toLocaleString('en-IN')} direct
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Public+Incentive = {result.capitalRequirements.fiscalContextShareOf2024_25CapexPct}% of AP Capex
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <h4 className="text-sm font-semibold text-slate-900 mb-2">
              5-Case Sensitivity Analysis ({result.targetName})
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 text-left">
                    <th className="py-1.5 font-medium">Sensitivity Case</th>
                    <th className="py-1.5 text-right font-medium">2034 Output</th>
                    <th className="py-1.5 text-right font-medium">2047 Output</th>
                    <th className="py-1.5 text-right font-medium">2047 Incremental</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {result.sensitivityAnalysis.map((s) => (
                    <tr key={s.caseLabel} className={s.caseLabel === 'Configured Base Case' ? 'bg-sky-50 font-semibold' : ''}>
                      <td className="py-1.5 text-slate-800">{s.caseLabel}</td>
                      <td className="py-1.5 text-right font-mono-num">{formatCr(s.output2034Cr)}</td>
                      <td className="py-1.5 text-right font-mono-num">{formatCr(s.output2047Cr)}</td>
                      <td className="py-1.5 text-right font-mono-num text-emerald-700">
                        +{formatCr(s.incremental2047Cr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
