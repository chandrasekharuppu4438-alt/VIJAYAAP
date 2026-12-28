import type { Ch7IntegratedDataStore } from '../core/dataIntegrationLayer';
import type {
  CriterionScoreDetail,
  District26Profile,
  DistrictInvestmentScore,
  DistrictSectorMatrixCell,
  InvestmentCorridor,
  InvestmentSectorId,
  ScoringCriterionWeight,
  SectorInvestmentScore,
} from '../core/types';

/**
 * Transparent 10-Factor Investment Prioritization Weighting Table (Sums to 100%).
 * Strictly documented as a HEURISTIC DECISION-SUPPORT FRAMEWORK — NOT an official
 * Government of Andhra Pradesh ranking.
 */
export const CH7_SCORING_WEIGHTS: ScoringCriterionWeight[] = [
  {
    criterionId: 'economic_growth_potential',
    label: 'Economic Growth Potential',
    weightPct: 14,
    normalizationMethod: 'Min-Max scaled verified DES 2023–24 GDDP scale + state 2024–25 FAE real growth anchor',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'current_sector_contribution',
    label: 'Current Sector / Output Contribution',
    weightPct: 12,
    normalizationMethod: 'Min-Max scaled verified DES 2023–24 state GDDP share (%) & 2024–25 FAE sectoral GVA share',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'employment_potential',
    label: 'Employment Potential',
    weightPct: 10,
    normalizationMethod: 'Implied DES population base + explicit sectoral labour-intensity proxy (PLFS district data pending)',
    dataBasis: 'STATE_BENCHMARK_PROXY',
  },
  {
    criterionId: 'infrastructure_readiness',
    label: 'Infrastructure Readiness',
    weightPct: 12,
    normalizationMethod: 'Log-normalized verified GIS economic density (Rs Cr/sq km) & LGD settlement reach (MoRTH road-km pending)',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'resource_availability',
    label: 'Resource Availability',
    weightPct: 10,
    normalizationMethod: 'Verified geodesic land area, LGD rural settlement footprint & parent-13 DAHD livestock endowment envelope',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'market_access',
    label: 'Market Access & Purchasing Power',
    weightPct: 10,
    normalizationMethod: 'Min-Max scaled verified DES 2023–24 Per Capita GDP (Rs) & regional economic density',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'district_development_gaps',
    label: 'District Development Gap (Catch-Up Need)',
    weightPct: 10,
    normalizationMethod: 'Inverse PCI gap vs AP state average (higher score awards greater catalytic weight to lagging districts)',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
  {
    criterionId: 'capital_requirements',
    label: 'Capital Absorption & Efficiency',
    weightPct: 8,
    normalizationMethod: 'Structural capital intensity suitability relative to district GDDP scale (DPIIT/RBI credit pending)',
    dataBasis: 'HEURISTIC_STRUCTURAL_SCORE',
  },
  {
    criterionId: 'risk_exposure',
    label: 'Risk-Adjusted Resilience (Higher = Lower Risk)',
    weightPct: 7,
    normalizationMethod: 'State FRBM/capex execution baseline adjusted for spatial concentration & semi-arid/terrain exposure',
    dataBasis: 'STATE_BENCHMARK_PROXY',
  },
  {
    criterionId: 'data_reliability',
    label: 'Official Data Reliability',
    weightPct: 7,
    normalizationMethod: 'Ratio of verified official district inputs to pending external departmental datasets (transparent penalty)',
    dataBasis: 'VERIFIED_OFFICIAL_INPUT',
  },
];

interface SectorDefinition {
  sectorId: InvestmentSectorId;
  sectorName: string;
  stateBenchmarkMetric: string;
  capitalIntensityLabel: SectorInvestmentScore['capitalIntensityLabel'];
  employmentElasticityJobsPerCr: number;
  // Base scores (0-100) per criterion anchored in verified 2024-25 FAE GVA, AP Budget BE & domain coverage
  criterionScores: Record<ScoringCriterionWeight['criterionId'], { score: number; basis: string }>;
  regionalAffinity: Record<'North Andhra' | 'Coastal Andhra' | 'Rayalaseema', number>; // multiplier 0.85 - 1.15
  densityPreference: 'URBAN_DENSE' | 'BALANCED' | 'RURAL_SPACIOUS';
}

export const CH7_SECTOR_DEFINITIONS: SectorDefinition[] = [
  {
    sectorId: 'agriculture_allied_dairy',
    sectorName: 'Agriculture, Dairy & Allied Value Chains',
    stateBenchmarkMetric: '35.29% State GVA Share; +10.70% Real Growth (2024–25 FAE); 33.97M Livestock (2019)',
    capitalIntensityLabel: 'Moderate',
    employmentElasticityJobsPerCr: 42,
    criterionScores: {
      economic_growth_potential: { score: 88, basis: '2024–25 FAE Agriculture & Allied real growth +10.70% (highest among 3 macro sectors)' },
      current_sector_contribution: { score: 86, basis: '35.29% of AP GVA (Rs 5.19 lakh Cr in 2024–25 FAE)' },
      employment_potential: { score: 84, basis: 'Primary rural employment absorber across 17,954 LGD villages (explicit proxy; PLFS pending)' },
      infrastructure_readiness: { score: 66, basis: 'Rs 15,237 Cr Irrigation + Rs 12,514 Cr Agri 2024–25 BE; cold-chain gaps remain' },
      resource_availability: { score: 90, basis: '33,968,690 verified 2019 major livestock + 163,888 km² geodesic footprint' },
      market_access: { score: 74, basis: 'Strong domestic dairy/aquaculture demand + coastal export gateways' },
      district_development_gaps: { score: 88, basis: 'Directly addresses all 6 Catch-Up Priority districts (<75% AP PCI)' },
      capital_requirements: { score: 78, basis: 'Moderate unit ticket size suitable for decentralized FPO/dairy/processing clusters' },
      risk_exposure: { score: 62, basis: 'Monsoon/cyclone & livestock disease sensitivity across coastal & Rayalaseema belts' },
      data_reliability: { score: 76, basis: 'State GVA + 13-dist 2019 Livestock verified; 26-dist crop yields & mandal livestock pending' },
    },
    regionalAffinity: { 'Coastal Andhra': 1.08, Rayalaseema: 1.04, 'North Andhra': 0.98 },
    densityPreference: 'RURAL_SPACIOUS',
  },
  {
    sectorId: 'services_it_digital',
    sectorName: 'Services, IT/ITeS & Urban Trade',
    stateBenchmarkMetric: '41.53% State GVA Share; +8.53% Real Growth (2024–25 FAE)',
    capitalIntensityLabel: 'Moderate',
    employmentElasticityJobsPerCr: 34,
    criterionScores: {
      economic_growth_potential: { score: 84, basis: '2024–25 FAE Services real growth +8.53%' },
      current_sector_contribution: { score: 94, basis: '41.53% of AP GVA (Rs 6.11 lakh Cr — largest macro sector)' },
      employment_potential: { score: 78, basis: 'High urban formal-job multiplier (district PLFS & STPI exports pending)' },
      infrastructure_readiness: { score: 76, basis: 'Strong urban anchor clusters in Visakhapatnam, NTR, Tirupati & Guntur' },
      resource_availability: { score: 70, basis: 'Anchored by Rs 33,111 Cr Education 2024–25 BE; AISHE district skill data pending' },
      market_access: { score: 86, basis: 'National/export digital services & dense urban purchasing power (PCI up to Rs 5.46L)' },
      district_development_gaps: { score: 54, basis: 'Naturally concentrates in Frontrunner districts unless tier-2 BPO hubs are seeded' },
      capital_requirements: { score: 80, basis: 'Lower physical capex per crore of GVA than heavy manufacturing/ports' },
      risk_exposure: { score: 74, basis: 'Lower weather exposure; sensitive to global IT demand cycles' },
      data_reliability: { score: 66, basis: 'State Services GVA verified; 26-district tertiary GVA & STPI turnover pending' },
    },
    regionalAffinity: { 'North Andhra': 1.06, 'Coastal Andhra': 1.05, Rayalaseema: 0.96 },
    densityPreference: 'URBAN_DENSE',
  },
  {
    sectorId: 'industrial_manufacturing',
    sectorName: 'Industrial & Manufacturing Clusters',
    stateBenchmarkMetric: '23.18% State GVA Share; +6.58% Real Growth (2024–25 FAE; +8.3% Mfg 2023–24)',
    capitalIntensityLabel: 'High',
    employmentElasticityJobsPerCr: 22,
    criterionScores: {
      economic_growth_potential: { score: 80, basis: 'Manufacturing grew +8.3% real in 2023–24; Industry +6.58% in 2024–25 FAE' },
      current_sector_contribution: { score: 72, basis: '23.18% of AP GVA (Rs 3.41 lakh Cr) — major headroom for industrialization' },
      employment_potential: { score: 74, basis: 'Strong formal manufacturing & ancillary jobs (district ASI & Udyam pending)' },
      infrastructure_readiness: { score: 72, basis: 'Coastal industrial corridor anchor (VCIC/CBIC); district power/road metrics pending' },
      resource_availability: { score: 78, basis: 'Large Rayalaseema & coastal land parcels (163,888 km² state geodesic footprint)' },
      market_access: { score: 82, basis: 'East-coast port proximity + Chennai/Bengaluru/Hyderabad corridor access' },
      district_development_gaps: { score: 72, basis: 'Can lift Transition & Rayalaseema districts when paired with industrial parks' },
      capital_requirements: { score: 58, basis: 'High upfront capex & long gestation requiring private anchor investors' },
      risk_exposure: { score: 66, basis: '51% historical state capex execution creates public enabling-infra delivery risk' },
      data_reliability: { score: 58, basis: 'State Industry GVA verified; 26-district ASI factories, fixed capital & IEM pending' },
    },
    regionalAffinity: { 'Coastal Andhra': 1.05, 'North Andhra': 1.04, Rayalaseema: 1.02 },
    densityPreference: 'BALANCED',
  },
  {
    sectorId: 'ports_logistics_infra',
    sectorName: 'Ports, Logistics & Core Infrastructure',
    stateBenchmarkMetric: 'Rs 32,713 Cr State Capex (2024–25 BE); Rs 8,035 Cr Transport; Rs 11,168 Cr Urban Dev',
    capitalIntensityLabel: 'Very High',
    employmentElasticityJobsPerCr: 16,
    criterionScores: {
      economic_growth_potential: { score: 82, basis: 'High indirect GDDP multiplier via coastal logistics & multimodal freight' },
      current_sector_contribution: { score: 70, basis: 'State Capex surged from Rs 7,244 Cr (2022–23 Act) to Rs 32,713 Cr (2024–25 BE)' },
      employment_potential: { score: 66, basis: 'Construction-phase surge + medium-term warehousing/freight employment' },
      infrastructure_readiness: { score: 74, basis: 'Verified coastline & major urban nodes (Visakhapatnam, Kakinada, Krishna, Nellore)' },
      resource_availability: { score: 80, basis: 'Long coastal frontage across North & Coastal Andhra' },
      market_access: { score: 88, basis: 'Maritime gateway serving hinterland Telangana, Odisha, Karnataka & Tamil Nadu' },
      district_development_gaps: { score: 68, basis: 'Feeder highways & rural roads unlock lagging interior districts' },
      capital_requirements: { score: 46, basis: 'Very high capital intensity requiring PPP / sovereign / multilateral finance' },
      risk_exposure: { score: 56, basis: 'High fiscal execution risk (4.6% RE fiscal deficit; 51% 2017–23 capex execution)' },
      data_reliability: { score: 62, basis: 'State capex & GIS verified; district MoRTH road-km & AP Maritime port tonnage pending' },
    },
    regionalAffinity: { 'Coastal Andhra': 1.12, 'North Andhra': 1.08, Rayalaseema: 0.88 },
    densityPreference: 'URBAN_DENSE',
  },
  {
    sectorId: 'renewable_green_energy',
    sectorName: 'Renewable Energy & Green Economy',
    stateBenchmarkMetric: 'High-Irradiance Rayalaseema Land Footprint (71,397 km² Geodesic Area)',
    capitalIntensityLabel: 'High',
    employmentElasticityJobsPerCr: 14,
    criterionScores: {
      economic_growth_potential: { score: 80, basis: 'Rapid national clean-energy & green-hydrogen demand trajectory (structural proxy)' },
      current_sector_contribution: { score: 62, basis: 'Growing utility-scale solar/wind base; district MW generation table pending' },
      employment_potential: { score: 56, basis: 'High installation-phase jobs; lower permanent O&M labour intensity' },
      infrastructure_readiness: { score: 64, basis: 'Requires grid substation MVA upgrades (district power data pending)' },
      resource_availability: { score: 88, basis: 'Rayalaseema holds 71,397.20 km² (43.56% of AP area) with low density (Rs 5.89 Cr/km²)' },
      market_access: { score: 74, basis: 'National ISTS grid integration + coastal green-ammonia export potential' },
      district_development_gaps: { score: 82, basis: 'Strong match for semi-arid Rayalaseema & interior Transition/Catch-Up districts' },
      capital_requirements: { score: 54, basis: 'Capital-intensive generation assets primarily led by private IPP equity/debt' },
      risk_exposure: { score: 68, basis: 'DISCOM off-take & tariff-settlement risk moderated by central SECI/ISTS PPAs' },
      data_reliability: { score: 54, basis: 'GIS land area verified; district renewable MW & substation MVA tables pending' },
    },
    regionalAffinity: { Rayalaseema: 1.15, 'Coastal Andhra': 0.94, 'North Andhra': 0.92 },
    densityPreference: 'RURAL_SPACIOUS',
  },
  {
    sectorId: 'health_education_social',
    sectorName: 'Health, Education & Social Infrastructure',
    stateBenchmarkMetric: 'Rs 33,111 Cr Education + Rs 18,732 Cr Health + Rs 47,277 Cr Welfare (2024–25 BE)',
    capitalIntensityLabel: 'Moderate',
    employmentElasticityJobsPerCr: 38,
    criterionScores: {
      economic_growth_potential: { score: 70, basis: 'Long-horizon human-capital productivity enabler for Vision 2047' },
      current_sector_contribution: { score: 84, basis: 'Combined Education+Health+Welfare exceeds 36.7% of AP 2024–25 BE Net Expenditure' },
      employment_potential: { score: 82, basis: 'High skilled/semi-skilled healthcare, teaching & community service staffing' },
      infrastructure_readiness: { score: 62, basis: 'Wide village footprint (17,954 LGD villages); district UDISE+/HMIS gaps pending' },
      resource_availability: { score: 76, basis: 'Backed by large statutory state budget allocations & centrally sponsored schemes' },
      market_access: { score: 72, basis: 'Universal domestic demand across all 26 districts' },
      district_development_gaps: { score: 94, basis: 'Highest equity impact in 6 Catch-Up Priority districts (Srikakulam, ASR, Manyam, etc.)' },
      capital_requirements: { score: 74, basis: 'Balanced public-private hospital/skilling models with manageable ticket sizes' },
      risk_exposure: { score: 72, basis: 'Low cyclicality; dependent on sustained state revenue budget space' },
      data_reliability: { score: 64, basis: 'State budgets verified; district UDISE+ GER/PTR & NFHS-5/HMIS beds pending' },
    },
    regionalAffinity: { 'North Andhra': 1.08, Rayalaseema: 1.05, 'Coastal Andhra': 0.96 },
    densityPreference: 'BALANCED',
  },
  {
    sectorId: 'rural_msme_enterprise',
    sectorName: 'Rural Economy, Handicrafts & MSMEs',
    stateBenchmarkMetric: 'Rs 15,899 Cr Rural Dev Budget (2024–25 BE); 17,954 LGD Villages; 679/688 Mandals',
    capitalIntensityLabel: 'Low',
    employmentElasticityJobsPerCr: 55,
    criterionScores: {
      economic_growth_potential: { score: 72, basis: 'Broad-based local consumption & agro-linked micro-enterprise expansion' },
      current_sector_contribution: { score: 68, basis: 'Rs 15,899 Cr Rural Development 2024–25 BE (+30.4% vs 2022–23 Actuals)' },
      employment_potential: { score: 92, basis: 'Highest jobs per Rs Cr among all 7 sectors (explicit assumption; Udyam/PLFS pending)' },
      infrastructure_readiness: { score: 60, basis: '679 Gazette / 688 active LGD mandals mapped; broadband & SERP credit data pending' },
      resource_availability: { score: 84, basis: '17,954 verified LGD villages providing broad artisan/rural enterprise network' },
      market_access: { score: 64, basis: 'Requires e-commerce, SHG aggregation & urban-corridor market linkages' },
      district_development_gaps: { score: 92, basis: 'Direct livelihood uplift in tribal/agency & lagging rural districts' },
      capital_requirements: { score: 90, basis: 'Low capital threshold per unit; strong SHG & priority-sector credit fit' },
      risk_exposure: { score: 70, basis: 'Diversified micro-units reduce single-project concentration risk' },
      data_reliability: { score: 64, basis: 'LGD village counts & rural budget verified; SERP SHG & RBI CD ratios pending' },
    },
    regionalAffinity: { 'North Andhra': 1.07, Rayalaseema: 1.05, 'Coastal Andhra': 1.0 },
    densityPreference: 'RURAL_SPACIOUS',
  },
];

function minMax(val: number, min: number, max: number): number {
  if (max <= min) return 50;
  return Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100));
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export interface InvestmentPrioritizationResult {
  methodologyHeader: {
    classification: 'HEURISTIC_DECISION_SUPPORT_FRAMEWORK';
    disclaimer: string;
    totalWeightPct: number;
    weights: ScoringCriterionWeight[];
  };
  districtRankings: DistrictInvestmentScore[];
  sectorRankings: SectorInvestmentScore[];
  districtSectorMatrix: DistrictSectorMatrixCell[];
  priorityCorridors: InvestmentCorridor[];
  developmentGapSummary: {
    frontrunnerDistricts: string[];
    catchUpPriorityDistricts: string[];
    topToBottomPciRatio: number;
    interDistrictPciGini: number;
    recommendedCatalyticFocus: string;
  };
}

export function buildInvestmentPrioritization(
  store: Ch7IntegratedDataStore,
  profiles: District26Profile[]
): InvestmentPrioritizationResult {
  const gddps = profiles.map((p) => p.gddp2023_24Cr.value ?? 0);
  const pcis = profiles.map((p) => p.perCapitaGdp2023_24Rs.value ?? 0);
  const pops = profiles.map((p) => p.impliedPopulationLakhs.value ?? 0);
  const areas = profiles.map((p) => p.geoAreaSqKm.value ?? 0);
  const logDens = profiles.map((p) => Math.log10(Math.max(1, p.economicDensityCrPerSqKm.value ?? 1)));
  const villages = profiles.map((p) => p.lgdVillagesCount);

  const bounds = {
    gddp: [Math.min(...gddps), Math.max(...gddps)] as const,
    pci: [Math.min(...pcis), Math.max(...pcis)] as const,
    pop: [Math.min(...pops), Math.max(...pops)] as const,
    area: [Math.min(...areas), Math.max(...areas)] as const,
    logDen: [Math.min(...logDens), Math.max(...logDens)] as const,
    vil: [Math.min(...villages), Math.max(...villages)] as const,
  };

  // 1. Score all 7 Sectors
  const sectorScoresRaw: SectorInvestmentScore[] = CH7_SECTOR_DEFINITIONS.map((sec) => {
    const breakdown: CriterionScoreDetail[] = CH7_SCORING_WEIGHTS.map((w) => {
      const entry = sec.criterionScores[w.criterionId];
      const weighted = (entry.score * w.weightPct) / 100;
      return {
        criterionId: w.criterionId,
        label: w.label,
        rawBasis: entry.basis,
        normalizedScore: round1(entry.score),
        weightPct: w.weightPct,
        weightedContribution: round1(weighted),
        dataBasis: w.dataBasis,
      };
    });
    const composite = round1(breakdown.reduce((a, b) => a + b.weightedContribution, 0));
    const top2 = [...breakdown]
      .sort((a, b) => b.weightedContribution - a.weightedContribution)
      .slice(0, 2)
      .map((c) => `${c.label} (${c.normalizedScore}/100)`)
      .join(' and ');

    return {
      sectorId: sec.sectorId,
      sectorName: sec.sectorName,
      sectorOpportunityIndex: composite,
      rank: 0,
      stateBenchmarkMetric: sec.stateBenchmarkMetric,
      capitalIntensityLabel: sec.capitalIntensityLabel,
      employmentElasticityJobsPerCr: sec.employmentElasticityJobsPerCr,
      dataReliabilityScore: sec.criterionScores.data_reliability.score,
      criterionBreakdown: breakdown,
      explainabilitySummary: `Scored ${composite}/100 (heuristic) driven primarily by ${top2}; data reliability rated ${sec.criterionScores.data_reliability.score}/100 due to pending district-level sectoral tables.`,
    };
  })
    .sort((a, b) => b.sectorOpportunityIndex - a.sectorOpportunityIndex)
    .map((s, idx) => ({ ...s, rank: idx + 1 }));

  // 2. Score all 26 Districts across the exact 10 weighted criteria
  const districtScoresRaw: DistrictInvestmentScore[] = profiles.map((p) => {
    const gddp = p.gddp2023_24Cr.value ?? 0;
    const pci = p.perCapitaGdp2023_24Rs.value ?? 0;
    const pop = p.impliedPopulationLakhs.value ?? 0;
    const area = p.geoAreaSqKm.value ?? 0;
    const density = p.economicDensityCrPerSqKm.value ?? 1;
    const logDen = Math.log10(Math.max(1, density));

    const sGrowth = round1(
      0.6 * minMax(gddp, bounds.gddp[0], bounds.gddp[1]) +
        0.4 * minMax(pci, bounds.pci[0], bounds.pci[1])
    );
    const sContrib = round1(minMax(gddp, bounds.gddp[0], bounds.gddp[1]));
    const sEmp = round1(minMax(pop, bounds.pop[0], bounds.pop[1]));
    const sInfra = round1(minMax(logDen, bounds.logDen[0], bounds.logDen[1]));
    const sRes = round1(
      0.55 * minMax(area, bounds.area[0], bounds.area[1]) +
        0.45 * minMax(p.lgdVillagesCount, bounds.vil[0], bounds.vil[1])
    );
    const sMarket = round1(
      0.65 * minMax(pci, bounds.pci[0], bounds.pci[1]) +
        0.35 * minMax(logDen, bounds.logDen[0], bounds.logDen[1])
    );
    // Catch-up need: inverse PCI score (lagging districts score higher on development-gap priority)
    const sDevGap = round1(100 - minMax(pci, bounds.pci[0], bounds.pci[1]));
    // Capital absorption readiness (structural scale + density)
    const sCap = round1(0.5 * sContrib + 0.5 * sInfra);
    // Risk resilience (higher = lower risk): base 68 adjusted for extreme concentration or arid/agency terrain
    const sRisk = round1(
      Math.max(
        48,
        Math.min(
          82,
          68 +
            (p.pciGapVsStateAvgPct > 0 ? 6 : -4) -
            (density > 80 ? 4 : 0) -
            (p.region === 'Rayalaseema' ? 3 : 0) -
            (p.lgdVillagesCount > 2000 ? 6 : 0)
        )
      )
    );
    // Official data reliability: all 26 have verified DES GDDP/PCI + GIS + LGD; penalize multi-parent livestock split & missing census codes
    const sReliability = round1(
      76 -
        (p.livestock.splitComplexity === 'MULTI_PARENT_REORGANISATION' ? 6 : 0) -
        (p.census2011Code === null ? 4 : 0)
    );

    const rawValues: Record<ScoringCriterionWeight['criterionId'], { score: number; basis: string }> = {
      economic_growth_potential: {
        score: sGrowth,
        basis: `FY 2023–24 GDDP Rs ${gddp.toLocaleString('en-IN')} Cr (#${p.gddpRank}) & PCI Rs ${pci.toLocaleString('en-IN')} (#${p.pciRank})`,
      },
      current_sector_contribution: {
        score: sContrib,
        basis: `${p.stateSharePct.value}% share of AP nominal GDDP (DES 2023–24)`,
      },
      employment_potential: {
        score: sEmp,
        basis: `Implied population ${pop} lakh (derived from DES GDDP/PCI; PLFS pending)`,
      },
      infrastructure_readiness: {
        score: sInfra,
        basis: `Log economic density Rs ${density} Cr/sq km across ${p.gazetteMandals2022} Gazette mandals (MoRTH road-km pending)`,
      },
      resource_availability: {
        score: sRes,
        basis: `Verified geodesic area ${area.toLocaleString('en-IN')} km² & ${p.lgdVillagesCount.toLocaleString('en-IN')} LGD villages`,
      },
      market_access: {
        score: sMarket,
        basis: `PCI ${p.pciRatioVsIndia}x India average & density Rs ${density} Cr/sq km`,
      },
      district_development_gaps: {
        score: sDevGap,
        basis: `Inverse PCI gap (${p.pciGapVsStateAvgPct >= 0 ? '+' : ''}${p.pciGapVsStateAvgPct}% vs AP avg Rs 2,66,995)`,
      },
      capital_requirements: {
        score: sCap,
        basis: 'Heuristic capital absorption proxy from verified GDDP scale & spatial density (DPIIT/RBI pending)',
      },
      risk_exposure: {
        score: sRisk,
        basis: 'State FRBM/51% capex execution baseline adjusted for spatial & regional exposure',
      },
      data_reliability: {
        score: sReliability,
        basis: `Verified DES+GIS+LGD; ${p.livestock.splitComplexity === 'MULTI_PARENT_REORGANISATION' ? 'multi-parent' : 'single-parent'} livestock lineage; district CFMS/ASI pending`,
      },
    };

    const breakdown: CriterionScoreDetail[] = CH7_SCORING_WEIGHTS.map((w) => {
      const entry = rawValues[w.criterionId];
      return {
        criterionId: w.criterionId,
        label: w.label,
        rawBasis: entry.basis,
        normalizedScore: entry.score,
        weightPct: w.weightPct,
        weightedContribution: round1((entry.score * w.weightPct) / 100),
        dataBasis: w.dataBasis,
      };
    });

    const composite = round1(breakdown.reduce((sum, c) => sum + c.weightedContribution, 0));
    // Risk-adjusted index discounts composite slightly by (1 - (100 - sRisk) * 0.0025)
    const riskAdjusted = round1(composite * (1 - (100 - sRisk) * 0.0025));

    const priorityBand: DistrictInvestmentScore['priorityBand'] =
      composite >= 60
        ? 'Tier 1: Immediate Anchor'
        : composite >= 50
        ? 'Tier 2: High Growth'
        : composite >= 42
        ? 'Tier 3: Targeted Transition'
        : 'Tier 4: Catch-Up Catalytic';

    const topDrivers = [...breakdown]
      .sort((a, b) => b.weightedContribution - a.weightedContribution)
      .slice(0, 3)
      .map((c) => `${c.label} (${c.normalizedScore})`)
      .join(', ');

    return {
      districtId: p.districtId,
      districtName: p.districtName,
      lgdDistrictCode: p.lgdDistrictCode,
      region: p.region,
      priorityRank: 0,
      districtInvestmentPriorityIndex: composite,
      riskAdjustedScore: riskAdjusted,
      dataReliabilityScore: sReliability,
      priorityBand,
      topRecommendedSectors: [],
      criterionBreakdown: breakdown,
      explainabilitySummary: `${p.districtName} achieved a heuristic index of ${composite}/100 (risk-adjusted ${riskAdjusted}/100), led by ${topDrivers}. District CFMS fiscal and ASI manufacturing tables remain pending.`,
      methodologyBadge: 'HEURISTIC_DECISION_SUPPORT_INDEX_NOT_OFFICIAL_GOVT_RANKING' as const,
    };
  })
    .sort((a, b) => b.districtInvestmentPriorityIndex - a.districtInvestmentPriorityIndex)
    .map((d, idx) => ({ ...d, priorityRank: idx + 1 }));

  // 3. Build 26 x 7 = 182-Cell District-Sector Investment Matrix
  const districtScoreById = new Map(districtScoresRaw.map((d) => [d.districtId, d]));
  const sectorScoreById = new Map(sectorScoresRaw.map((s) => [s.sectorId, s]));
  const districtSectorMatrix: DistrictSectorMatrixCell[] = [];

  for (const profile of profiles) {
    const dScore = districtScoreById.get(profile.districtId)!;
    const density = profile.economicDensityCrPerSqKm.value ?? 5;
    const cellsForDistrict: DistrictSectorMatrixCell[] = [];

    for (const secDef of CH7_SECTOR_DEFINITIONS) {
      const sScore = sectorScoreById.get(secDef.sectorId)!;
      const regionalFactor = secDef.regionalAffinity[profile.region];
      let densityFit = 1.0;
      if (secDef.densityPreference === 'URBAN_DENSE') {
        densityFit = density >= 18 ? 1.12 : density >= 9 ? 1.02 : 0.9;
      } else if (secDef.densityPreference === 'RURAL_SPACIOUS') {
        densityFit = density <= 10 ? 1.08 : density <= 22 ? 1.0 : 0.9;
      }
      // Catch-up boost for social/rural sectors in lagging districts
      const gapBoost =
        (secDef.sectorId === 'health_education_social' ||
          secDef.sectorId === 'rural_msme_enterprise') &&
        profile.pciGapVsStateAvgPct < -25
          ? 1.12
          : 1.0;

      const rawCombined =
        (0.55 * dScore.districtInvestmentPriorityIndex + 0.45 * sScore.sectorOpportunityIndex) *
        regionalFactor *
        densityFit *
        gapBoost;
      const compositeScore = round1(Math.max(20, Math.min(98, rawCombined)));
      const riskAdjustedScore = round1(
        Math.max(18, Math.min(95, compositeScore * (dScore.riskAdjustedScore / Math.max(1, dScore.districtInvestmentPriorityIndex))))
      );
      const dataReliabilityScore = round1(
        0.5 * dScore.dataReliabilityScore + 0.5 * sScore.dataReliabilityScore
      );

      const cell: DistrictSectorMatrixCell = {
        districtId: profile.districtId,
        districtName: profile.districtName,
        region: profile.region,
        sectorId: secDef.sectorId,
        sectorName: secDef.sectorName,
        compositeScore,
        riskAdjustedScore,
        dataReliabilityScore,
        rationale: `${profile.districtName} (${profile.region}, density Rs ${density} Cr/km²) × ${secDef.sectorName}: regional fit ${regionalFactor}x, spatial fit ${densityFit}x.`,
      };
      cellsForDistrict.push(cell);
      districtSectorMatrix.push(cell);
    }

    dScore.topRecommendedSectors = cellsForDistrict
      .sort((a, b) => b.compositeScore - a.compositeScore)
      .slice(0, 3)
      .map((c) => `${c.sectorName} (${c.compositeScore})`);
  }

  // 4. Priority Investment Corridors (Aggregated strictly from verified DES 2023-24 + GIS figures)
  const profileById = new Map(profiles.map((p) => [p.districtId, p]));
  const totalStateGddp = store.advancedIntelligence.economicComparison2023_24.stateTotalGddpCr;

  const corridorSpecs: Array<{
    corridorId: string;
    corridorName: string;
    corridorType: string;
    districtIds: string[];
    focusSectors: string[];
    verifiedSpatialBasis: string;
  }> = [
    {
      corridorId: 'vcic-north-coastal',
      corridorName: 'Visakhapatnam–Anakapalli–Kakinada–East Godavari Coastal Industrial & Maritime Corridor (VCIC North)',
      corridorType: 'Maritime Export, Petrochemical, Pharma & IT Anchor',
      districtIds: ['visakhapatnam', 'anakapalli', 'kakinada', 'east-godavari'],
      focusSectors: ['Ports, Logistics & Core Infrastructure', 'Industrial & Manufacturing Clusters', 'Services, IT/ITeS & Urban Trade'],
      verifiedSpatialBasis: 'Contiguous North/Godavari coastline verified on dissolved EPSG:4326 boundaries.',
    },
    {
      corridorId: 'capital-delta-hub',
      corridorName: 'NTR–Krishna–Guntur–Eluru–West Godavari Capital & Delta Logistics Belt',
      corridorType: 'Services, Agro-Processing, Aquaculture & Multimodal Hub',
      districtIds: ['ntr', 'krishna', 'guntur', 'eluru', 'west-godavari'],
      focusSectors: ['Services, IT/ITeS & Urban Trade', 'Agriculture, Dairy & Allied Value Chains', 'Ports, Logistics & Core Infrastructure'],
      verifiedSpatialBasis: 'Highest regional economic density cluster in Coastal Andhra (Krishna–Godavari delta).',
    },
    {
      corridorId: 'cbic-south-electronics',
      corridorName: 'Tirupati–SPSR Nellore–Chittoor Electronics, Aerospace & Port Corridor (CBIC)',
      corridorType: 'Electronics Manufacturing, Aerospace & Deep-Water Port Gateway',
      districtIds: ['tirupati', 'nellore', 'chittoor'],
      focusSectors: ['Industrial & Manufacturing Clusters', 'Ports, Logistics & Core Infrastructure', 'Services, IT/ITeS & Urban Trade'],
      verifiedSpatialBasis: 'Southern AP gateway adjacent to Chennai/Sri City industrial belt on verified EPSG:4326 geometry.',
    },
    {
      corridorId: 'rayalaseema-renewable-agro',
      corridorName: 'Ananthapuramu–Sri Sathya Sai–YSR Kadapa–Kurnool–Nandyal Renewable & Agro-Livestock Belt',
      corridorType: 'Utility-Scale Solar/Wind, Small-Ruminant Value Chain & Auto Ancillaries',
      districtIds: ['ananthapuramu', 'sri-sathya-sai', 'ysr-kadapa', 'kurnool', 'nandyal'],
      focusSectors: ['Renewable Energy & Green Economy', 'Agriculture, Dairy & Allied Value Chains', 'Industrial & Manufacturing Clusters'],
      verifiedSpatialBasis: 'Contiguous Rayalaseema landmass backed by highest verified 2019 sheep LQ (1.13–1.44 in parent-13 districts).',
    },
    {
      corridorId: 'north-tribal-catchup',
      corridorName: 'Srikakulam–Vizianagaram–Parvathipuram Manyam–Alluri Sitharama Raju Catch-Up Catalytic Zone',
      corridorType: 'Rural MSME, Horticulture, Eco-Tourism & Social Infrastructure Convergence',
      districtIds: ['srikakulam', 'vizianagaram', 'parvathipuram-manyam', 'alluri-sitharama-raju'],
      focusSectors: ['Health, Education & Social Infrastructure', 'Rural Economy, Handicrafts & MSMEs', 'Agriculture, Dairy & Allied Value Chains'],
      verifiedSpatialBasis: '4 of 6 Catch-Up Priority districts (<75% AP PCI) containing 6,733 LGD villages across 24,739 km².',
    },
  ];

  const priorityCorridors: InvestmentCorridor[] = corridorSpecs.map((spec) => {
    const members = spec.districtIds.map((id) => profileById.get(id)!).filter(Boolean);
    const combinedGddp = members.reduce((s, m) => s + (m.gddp2023_24Cr.value ?? 0), 0);
    const combinedArea = round1(members.reduce((s, m) => s + (m.geoAreaSqKm.value ?? 0), 0));
    const combinedPop = members.reduce((s, m) => s + (m.impliedPopulationLakhs.value ?? 0), 0);
    const weightedPci = combinedPop > 0 ? Math.round((combinedGddp * 100) / combinedPop) : 0;

    return {
      corridorId: spec.corridorId,
      corridorName: spec.corridorName,
      corridorType: spec.corridorType,
      districtIds: members.map((m) => m.districtId),
      districtNames: members.map((m) => m.districtName),
      combinedGddp2023_24Cr: combinedGddp,
      stateGddpSharePct: Math.round((combinedGddp / totalStateGddp) * 10000) / 100,
      combinedGeoAreaSqKm: combinedArea,
      corridorEconomicDensityCrPerSqKm:
        combinedArea > 0 ? Math.round((combinedGddp / combinedArea) * 100) / 100 : 0,
      weightedPciRs: weightedPci,
      focusSectors: spec.focusSectors,
      verifiedSpatialBasis: spec.verifiedSpatialBasis,
      pendingOfficialInputs: [
        'APIIC industrial park land parcels & occupancy',
        'MoRTH NH/SH corridor freight volume & port MMT throughput',
        'DPIIT IEM implemented investment & RBI district credit-deposit ratio',
      ],
    };
  });

  const econ = store.advancedIntelligence.economicComparison2023_24;
  return {
    methodologyHeader: {
      classification: 'HEURISTIC_DECISION_SUPPORT_FRAMEWORK',
      disclaimer:
        'All District Priority Index, Sector Opportunity Index, and 26×7 Matrix scores are transparent heuristic decision-support indices computed from verified DES 2023–24 GDDP/PCI, dissolved official GIS geometry, LGD settlement reach, and explicit state benchmarks. They are NOT official Government of Andhra Pradesh rankings.',
      totalWeightPct: CH7_SCORING_WEIGHTS.reduce((s, w) => s + w.weightPct, 0),
      weights: CH7_SCORING_WEIGHTS,
    },
    districtRankings: districtScoresRaw,
    sectorRankings: sectorScoresRaw,
    districtSectorMatrix,
    priorityCorridors,
    developmentGapSummary: {
      frontrunnerDistricts: profiles
        .filter((p) => p.developmentTier.startsWith('Frontrunner'))
        .map((p) => p.districtName),
      catchUpPriorityDistricts: profiles
        .filter((p) => p.developmentTier.startsWith('Catch-Up'))
        .map((p) => p.districtName),
      topToBottomPciRatio: econ.pciMaxToMinRatio,
      interDistrictPciGini: econ.districtPciGini,
      recommendedCatalyticFocus:
        'Pair anchor corridor expansion (VCIC/CBIC/Capital Delta) with targeted public-catalytic social, agro-livestock, and MSME investments across the 6 Catch-Up Priority districts (Srikakulam, Parvathipuram Manyam, Alluri Sitharama Raju, Vizianagaram, Kurnool, Palnadu) to narrow the 3.43x per-capita output gap.',
    },
  };
}
