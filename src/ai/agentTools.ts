import { z } from 'zod';
import { AP_DISTRICTS, AP_INFRASTRUCTURE_NODES } from '../data/apDistricts';
import { AP_DISTRICT_GEO, AP_HUB_LATLNG, haversineKm } from '../data/apGeoJson';
import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import {
  computeAllDistrictAnalytics,
  computeFinancialFeasibility,
  DEFAULT_DEI_WEIGHTS,
} from '../utils/analytics';
import {
  runClassificationAndShap,
  runDistrictEtsWalkForward,
  runIsolationForest,
} from '../ml/index';
import {
  optimizeStateCapitalAllocation,
  type AllocationStrategy,
} from '../utils/budgetOptimizer';
import {
  runMacroShockStressTest,
  type ShockPresetId,
} from '../utils/stressTestEngine';
import {
  evaluatePolicyIncentiveRoi,
  type EnterpriseTier,
  type SocialPriority,
} from '../utils/policyIncentiveEngine';
import {
  simulateSwarnaAndhra2047,
  type Vision2047Pathway,
} from '../utils/vision2047Engine';
import {
  optimizeApInvestmentPortfolio,
  type PortfolioStrategy,
} from '../utils/portfolioOptimizer';
import {
  optimizeLogisticsNetwork,
  type CommodityProfile,
  type CorridorScenarioId,
  type FreightMode,
} from '../utils/logisticsNetworkEngine';
import {
  simulateDairyValueChain,
  type CrosswalkAllocationMethod,
  type DairyStrategyPreset,
} from '../utils/dairyValueChainEngine';
import {
  simulateFiscalSustainability,
  type FiscalPresetId,
} from '../utils/fiscalSustainabilityEngine';
import {
  simulateCleanEnergyGrid,
  type CleanEnergyPresetId,
} from '../utils/cleanEnergyGridEngine';
import {
  simulateWorkforceDividend,
  type WorkforcePresetId,
} from '../utils/workforceDividendEngine';
import {
  simulateWaterIrrigationBasin,
  type WaterIrrigationPresetId,
} from '../utils/waterIrrigationEngine';
import { hybridSearchRag, type RagSourceType } from './ragEngine';

export interface AgentToolDeclaration {
  type: 'function';
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface ToolExecutionOutcome {
  name: string;
  summary: string;
  data: unknown;
  citations: string[];
}

const VALID_DISTRICT_IDS = new Set(AP_DISTRICTS.map((d) => d.id));
const VALID_SECTOR_IDS = new Set(INVESTMENT_SECTORS.map((s) => s.id));

export const AGENT_TOOL_DECLARATIONS: AgentToolDeclaration[] = [
  {
    type: 'function',
    name: 'search_knowledge_base',
    description:
      'Run hybrid BM25 + semantic search over AP Government policies, 26-district baselines, 13-district historical livestock census (2007 vs 2019), 13-to-26 boundary crosswalks, and methodology documentation.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Search query covering policies, districts, livestock, or analytical methodology.',
        },
        sourceType: {
          type: 'string',
          enum: ['policy', 'district', 'livestock', 'crosswalk', 'methodology'],
          description: 'Optional filter by document category.',
        },
        topK: {
          type: 'integer',
          description: 'Number of top chunks to return (1 to 8).',
        },
      },
      required: ['query'],
    },
  },
  {
    type: 'function',
    name: 'query_district_analytics',
    description:
      'Retrieve exact deterministic 2024–25 analytical baseline metrics (GDDP, NDDP, PCI, real growth, DEI score, rank, devClass, sectoral GVA shares, diversification, risk) for specific AP districts or a regional leaderboard.',
    parameters: {
      type: 'object',
      properties: {
        districtIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Optional list of district IDs (e.g. ["visakhapatnam", "tirupati"]).',
        },
        region: {
          type: 'string',
          enum: ['North Andhra', 'Coastal Andhra', 'Rayalaseema'],
          description: 'Optional AP macro-region filter.',
        },
        sortBy: {
          type: 'string',
          enum: ['deiScore', 'gddpCurrentCr', 'perCapitaIncomeRs', 'realGrowthPct', 'compositeRiskScore'],
          description: 'Metric to sort districts descending.',
        },
        limit: {
          type: 'integer',
          description: 'Maximum rows to return (1 to 10).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'compute_gis_catchment',
    description:
      'Compute true WGS84 EPSG:4326 Haversine great-circle distances around an Andhra Pradesh district to find nearby ports, airports, industrial corridors, SEZs, and neighboring districts within a radius in kilometers.',
    parameters: {
      type: 'object',
      properties: {
        districtId: {
          type: 'string',
          description: 'Target AP district ID (e.g. "visakhapatnam", "nellore", "kurnool").',
        },
        radiusKm: {
          type: 'number',
          description: 'Search radius in kilometers (25 to 400).',
        },
      },
      required: ['districtId', 'radiusKm'],
    },
  },
  {
    type: 'function',
    name: 'run_investment_dcf',
    description:
      'Run the deterministic after-tax Unlevered FCFF DCF project finance calculator (NPV, Project IRR, Payback, Operating Margin, and after-tax DSCR) for an investment project in an Andhra Pradesh district and sector.',
    parameters: {
      type: 'object',
      properties: {
        districtId: {
          type: 'string',
          description: 'Target AP district ID.',
        },
        sectorId: {
          type: 'string',
          enum: [
            'food-processing',
            'manufacturing',
            'logistics',
            'aquaculture',
            'renewable-energy',
            'dairy-livestock',
            'it-services',
            'tourism',
          ],
          description: 'Target investment sector ID.',
        },
        capexCr: { type: 'number', description: 'Optional CAPEX in INR Crore (10 to 5000).' },
        annualRevenueCr: { type: 'number', description: 'Optional Year-1 revenue in INR Crore (5 to 5000).' },
        annualOpexCr: { type: 'number', description: 'Optional Year-1 OPEX in INR Crore (2 to 4500).' },
        discountRatePct: { type: 'number', description: 'Optional WACC discount rate % (6 to 22).' },
      },
      required: ['districtId', 'sectorId'],
    },
  },
  {
    type: 'function',
    name: 'run_ml_and_forecast_diagnostic',
    description:
      'Execute the Phase 4 trained ML suite for a district: Holt Damped-Trend ETS walk-forward forecast (MAE, RMSE, MAPE, empirical 80%/95% intervals), top Game-Theoretic Permutation SHAP drivers, and Isolation Forest structural anomaly score.',
    parameters: {
      type: 'object',
      properties: {
        districtId: {
          type: 'string',
          description: 'Target AP district ID.',
        },
        horizonYears: {
          type: 'integer',
          description: 'Forecast horizon in years (3 to 10, default 5).',
        },
      },
      required: ['districtId'],
    },
  },
  {
    type: 'function',
    name: 'optimize_state_budget',
    description:
      'Run the deterministic KKT concave statewide capital allocation optimizer across all 26 Andhra Pradesh districts to maximize incremental 5-year GDDP and/or compress regional Per Capita Income Gini inequality.',
    parameters: {
      type: 'object',
      properties: {
        totalBudgetCr: {
          type: 'number',
          description: 'Total state capital budget in INR Crore (500 to 250000, default 25000).',
        },
        strategy: {
          type: 'string',
          enum: ['balanced_pareto', 'growth_frontier', 'regional_convergence', 'corridor_catalyst'],
          description: 'Capital allocation policy objective.',
        },
        equityWeight: {
          type: 'number',
          description: 'Equity vs efficiency weight between 0 (pure growth) and 1 (maximum regional convergence).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'run_macro_stress_test',
    description:
      'Run the deterministic Spatial Leontief-Contagion macro-shock stress test across all 26 AP districts (e.g., Bay of Bengal cyclone, Rayalaseema monsoon drought, global freight shock, or input inflation) to quantify direct GDDP loss, 2-hop spatial spillover, recovery horizon, and fiscal relief need.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: [
            'bay_cyclone',
            'rayalaseema_drought',
            'export_freight_shock',
            'input_inflation_spike',
            'custom',
          ],
          description: 'Macro shock scenario preset.',
        },
        targetRegion: {
          type: 'string',
          enum: ['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema'],
          description: 'Optional epicenter region override.',
        },
        spatialContagionRho: {
          type: 'number',
          description: 'Optional spatial spillover coefficient between 0 and 0.45.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'evaluate_policy_incentives',
    description:
      'Evaluate eligible AP Government Policy 4.0 subsidies (POL-IND-2024, POL-FP-2024, POL-CE-2024, POL-MAR-2024, POL-IT-2024, POL-MSME-2024), pre- vs post-incentive Unlevered FCFF NPV/IRR/DSCR uplift, AP Treasury 10-year Fiscal BCR, and top industrial corridor site-selection rankings across all 26 AP districts.',
    parameters: {
      type: 'object',
      properties: {
        districtId: {
          type: 'string',
          description: 'Target AP district ID (e.g. "tirupati", "visakhapatnam", "kurnool").',
        },
        sectorId: {
          type: 'string',
          enum: [
            'food-processing',
            'manufacturing',
            'logistics',
            'aquaculture',
            'renewable-energy',
            'dairy-livestock',
            'it-services',
            'tourism',
          ],
          description: 'Target investment sector ID.',
        },
        capexCr: {
          type: 'number',
          description: 'Optional project CAPEX in INR Crore (10 to 5000).',
        },
        enterpriseTier: {
          type: 'string',
          enum: ['msme', 'large', 'mega'],
          description: 'Enterprise tier for AP policy subsidy eligibility.',
        },
        socialPriority: {
          type: 'string',
          enum: ['general', 'women_sc_st'],
          description: 'Optional priority category for AP MSME / Food Processing extra subsidy.',
        },
      },
      required: ['districtId', 'sectorId'],
    },
  },
  {
    type: 'function',
    name: 'simulate_swarna_andhra_2047',
    description:
      'Run the bottom-up 26-district Swarna Andhra @ 2047 statewide macroeconomic convergence simulator (2025–2047) to project GSDP in INR Lakh Cr & USD Trillion, $1T/$2T crossing years, Per Capita Income, sectoral structural shift, regional shares, and β-convergence PCI Gini compression.',
    parameters: {
      type: 'object',
      properties: {
        pathway: {
          type: 'string',
          enum: ['baseline_trend', 'swarna_andhra_2047', 'convergence_first', 'climate_constrained'],
          description: 'Statewide macro pathway preset.',
        },
        targetGsdp2047LakhCr: {
          type: 'number',
          description: 'Optional 2047 statewide GSDP goal in INR Lakh Crore (60 to 350, default 195).',
        },
        convergenceTransferIntensity: {
          type: 'number',
          description: 'Optional regional β-convergence transfer intensity between 0 and 1.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'optimize_investment_portfolio',
    description:
      'Construct and optimize a correlated multi-district Andhra Pradesh private/PPP investment portfolio using Markowitz Mean-Variance optimization and Cholesky Monte Carlo 95% VaR/CVaR across flagship VCIC, CBIC, HBIC & Coastal deals with optional AP Policy 4.0 incentives.',
    parameters: {
      type: 'object',
      properties: {
        totalCapitalCr: {
          type: 'number',
          description: 'Total fund/investor capital in INR Crore (100 to 25000, default 1500).',
        },
        strategy: {
          type: 'string',
          enum: ['max_sharpe', 'min_variance', 'risk_parity', 'balanced_corridor'],
          description: 'Portfolio optimization objective.',
        },
        includePolicyIncentives: {
          type: 'boolean',
          description: 'Whether to include AP Policy 4.0 subsidies in deal IRR expectations (default true).',
        },
        maxSingleDealPct: {
          type: 'number',
          description: 'Maximum single-deal concentration cap % (20 to 60, default 32).',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'optimize_freight_logistics',
    description:
      'Run the deterministic Dijkstra Shortest-Path & Huff Spatial Gravity Port-Hinterland Logistics Network Optimizer across all 26 AP districts and 4 major maritime ports (Visakhapatnam, Kakinada, Machilipatnam, Krishnapatnam) to compare Highway Trucking, Intermodal Rail, and Coastal Hybrid cost, transit time, Scope-3 CO2, and port market shares under corridor or congestion scenarios.',
    parameters: {
      type: 'object',
      properties: {
        originDistrictId: {
          type: 'string',
          description: 'Origin AP district ID (e.g. "tirupati", "kurnool", "guntur").',
        },
        mode: {
          type: 'string',
          enum: ['highway_truck', 'rail_intermodal', 'coastal_hybrid'],
          description: 'Primary freight transport mode.',
        },
        commodityProfile: {
          type: 'string',
          enum: ['agri_aqua', 'auto_electronics', 'pharma_chemicals', 'minerals_steel'],
          description: 'Cargo commodity class.',
        },
        cargoTonnes: {
          type: 'number',
          description: 'Shipment batch size in metric tonnes (10 to 50000, default 1200).',
        },
        corridorScenario: {
          type: 'string',
          enum: [
            'baseline',
            'machilipatnam_upgrade',
            'dfc_rail_electrification',
            'vizag_port_congestion',
            'rayalaseema_expressway',
          ],
          description: 'Corridor upgrade or port congestion stress scenario.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'simulate_dairy_value_chain',
    description:
      'Run the deterministic 13-to-26 Mandal-Weighted Livestock Crosswalk & Dairy Value-Chain Simulator (2025–2035) across all 26 AP districts with 100% headcount mass conservation to project milk output (MMT / LLPD), dairy GVA uplift, Bulk Milk Cooler (BMC) cold-chain capex, AP POL-FP-2024 30% capital subsidy, spoilage savings, and climate-smart biogas CO2e abatement.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: ['baseline', 'white_revolution_2', 'cold_chain_value_add', 'climate_smart_biogas'],
          description: 'Dairy modernization policy preset.',
        },
        allocationMethod: {
          type: 'string',
          enum: ['mandal_weighted', 'agri_area_weighted'],
          description: '13-to-26 crosswalk disaggregation weighting method.',
        },
        coldChainTargetPct: {
          type: 'number',
          description: 'Optional target organized cold-chain coverage % (25 to 85).',
        },
        valueAddSharePct: {
          type: 'number',
          description: 'Optional target value-added dairy processing share % (10 to 60).',
        },
        focusDistrictId: {
          type: 'string',
          description: 'Optional spotlight AP district ID (e.g. "chittoor", "guntur", "prakasam").',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'simulate_state_fiscal_frbm',
    description:
      'Run the deterministic Andhra Pradesh State Fiscal Buoyancy, 26-District Own-Tax Revenue (SGST, Stamp Duty, Excise, Royalties) & FRBM Debt-Sustainability Simulator (2025–2035) to evaluate Debt-to-GSDP dynamics, Fiscal & Revenue Deficits, Interest-to-Revenue ratio (IP/RR), FRBM 3.5% compliance, and safe annual Capital Outlay headroom.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: ['current_baseline', 'frbm_consolidation', 'capex_led_growth', 'revenue_shock_stress'],
          description: 'State fiscal policy preset.',
        },
        nominalGsdpGrowthPct: {
          type: 'number',
          description: 'Optional nominal GSDP annual growth rate % (7.5 to 16.0).',
        },
        sgstBuoyancy: {
          type: 'number',
          description: 'Optional SGST tax buoyancy elasticity (0.85 to 1.50).',
        },
        capexTargetGsdpPct: {
          type: 'number',
          description: 'Optional annual Capital Outlay target as % of GSDP (1.5 to 6.0).',
        },
        focusDistrictId: {
          type: 'string',
          description: 'Optional spotlight AP district ID for own-tax contribution breakdown.',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'simulate_clean_energy_grid',
    description:
      'Run the deterministic Andhra Pradesh Clean Energy Policy 4.0 (POL-CE-2024), Rayalaseema Pumped-Hydro Storage & Kakinada–Vizag Green Hydrogen Grid Transition Simulator (2025–2035) across all 26 districts to evaluate Renewable Penetration, Grid Curtailment, Industrial Tariff reduction, Green H2 LCOH ($/kg), Green Ammonia exports, CBAM savings, CO2e abatement, and Energy-Shock Resilience Shield.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: [
            'baseline_grid',
            'rayalaseema_psp_hub',
            'kakinada_vizag_green_h2',
            'net_zero_industrial_2035',
          ],
          description: 'Clean energy grid transition scenario preset.',
        },
        solarWindTargetGw: {
          type: 'number',
          description: 'Optional 2035 Solar & Wind capacity target in GW (15 to 85).',
        },
        pumpedHydroGw: {
          type: 'number',
          description: 'Optional Pumped-Hydro Storage (PSP) capacity target in GW (2 to 22).',
        },
        electrolyzerGw: {
          type: 'number',
          description: 'Optional Green Hydrogen electrolyzer capacity in GW (0.5 to 12).',
        },
        focusDistrictId: {
          type: 'string',
          description: 'Optional spotlight AP district ID (e.g. "kurnool", "anantapur", "kakinada", "visakhapatnam").',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'simulate_workforce_skill_dividend',
    description:
      'Run the deterministic Andhra Pradesh Human Capital, Skill-Demand Matching, Female LFPR & Industrial Workforce Dividend Simulator (2025–2035) across all 26 districts to evaluate STEM graduate retention, ITI/apprenticeship pipelines, Tier-1 metro wage arbitrage, formal job creation, skilling fiscal ROI, and demographic GSDP dividend.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: [
            'status_quo_migration',
            'vizag_amaravati_gcc',
            'corridor_iti_apprenticeship',
            'women_lfpr_demographic_dividend',
          ],
          description: 'Workforce and skill policy scenario preset.',
        },
        targetFemaleLfprPct: {
          type: 'number',
          description: 'Optional 2035 Female Labor Force Participation Rate target % (32 to 56).',
        },
        annualUpskillingLakh: {
          type: 'number',
          description: 'Optional annual youth upskilling volume in lakhs/yr (2.0 to 14.0).',
        },
        stemRetentionBoostPct: {
          type: 'number',
          description: 'Optional STEM/engineering retention boost % (0 to 65).',
        },
        focusDistrictId: {
          type: 'string',
          description: 'Optional spotlight AP district ID (e.g. "visakhapatnam", "ntr", "tirupati", "guntur").',
        },
      },
    },
  },
  {
    type: 'function',
    name: 'simulate_water_irrigation_basin',
    description:
      'Run the deterministic Andhra Pradesh River-Basin Water, Polavaram–Godavari–Krishna–Penna Interlinking, Micro-Irrigation & Crop Diversification Optimizer (2025–2035) across all 26 districts and 4 river basins to evaluate TMCft water secured, groundwater extraction safety, drought-safe cropped area, farm income per hectare, and Agri-Horti GVA uplift.',
    parameters: {
      type: 'object',
      properties: {
        preset: {
          type: 'string',
          enum: [
            'baseline_canal',
            'polavaram_interlinking',
            'rayalaseema_micro_horticulture',
            'climate_resilient_basin_2035',
          ],
          description: 'River-basin water and irrigation policy preset.',
        },
        polavaramCompletionPct: {
          type: 'number',
          description: 'Optional Polavaram project completion % (40 to 100).',
        },
        godavariPennaDiversionTmc: {
          type: 'number',
          description: 'Optional Godavari–Krishna–Penna southward transfer in TMCft (20 to 220).',
        },
        microIrrigationCoveragePct: {
          type: 'number',
          description: 'Optional micro-irrigation drip/sprinkler adoption % (25 to 82).',
        },
        monsoonAnomalyPct: {
          type: 'number',
          description: 'Optional monsoon rainfall anomaly % (-30 drought to +15 surplus).',
        },
        focusDistrictId: {
          type: 'string',
          description: 'Optional spotlight AP district ID (e.g. "ananthapuramu", "ysr-kadapa", "west-godavari", "guntur").',
        },
      },
    },
  },
];

const searchArgsSchema = z.object({
  query: z.string().trim().min(1).max(400),
  sourceType: z.enum(['policy', 'district', 'livestock', 'crosswalk', 'methodology']).optional(),
  topK: z.coerce.number().int().min(1).max(8).default(5),
});

const queryDistrictArgsSchema = z.object({
  districtIds: z.array(z.string().trim()).max(10).optional(),
  region: z.enum(['North Andhra', 'Coastal Andhra', 'Rayalaseema']).optional(),
  sortBy: z
    .enum(['deiScore', 'gddpCurrentCr', 'perCapitaIncomeRs', 'realGrowthPct', 'compositeRiskScore'])
    .default('deiScore'),
  limit: z.coerce.number().int().min(1).max(10).default(6),
});

const gisCatchmentArgsSchema = z.object({
  districtId: z.string().trim().refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown districtId'),
  radiusKm: z.coerce.number().min(25).max(400).default(150),
});

const investmentDcfArgsSchema = z.object({
  districtId: z.string().trim().refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown districtId'),
  sectorId: z.string().trim().refine((id) => VALID_SECTOR_IDS.has(id), 'Unknown sectorId'),
  capexCr: z.coerce.number().min(10).max(5000).optional(),
  annualRevenueCr: z.coerce.number().min(5).max(5000).optional(),
  annualOpexCr: z.coerce.number().min(2).max(4500).optional(),
  discountRatePct: z.coerce.number().min(6).max(22).optional(),
});

const mlDiagArgsSchema = z.object({
  districtId: z.string().trim().refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown districtId'),
  horizonYears: z.coerce.number().int().min(3).max(10).default(5),
});

const optimizeBudgetArgsSchema = z.object({
  totalBudgetCr: z.coerce.number().min(500).max(250_000).default(25_000),
  strategy: z
    .enum(['balanced_pareto', 'growth_frontier', 'regional_convergence', 'corridor_catalyst'])
    .default('balanced_pareto'),
  equityWeight: z.coerce.number().min(0).max(1).default(0.45),
});

const macroStressArgsSchema = z.object({
  preset: z
    .enum([
      'bay_cyclone',
      'rayalaseema_drought',
      'export_freight_shock',
      'input_inflation_spike',
      'custom',
    ])
    .default('bay_cyclone'),
  targetRegion: z.enum(['All', 'North Andhra', 'Coastal Andhra', 'Rayalaseema']).optional(),
  spatialContagionRho: z.coerce.number().min(0).max(0.45).optional(),
});

const policyIncentiveArgsSchema = z.object({
  districtId: z.string().trim().refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown districtId'),
  sectorId: z.string().trim().refine((id) => VALID_SECTOR_IDS.has(id), 'Unknown sectorId'),
  capexCr: z.coerce.number().min(10).max(5000).optional(),
  enterpriseTier: z.enum(['msme', 'large', 'mega']).optional(),
  socialPriority: z.enum(['general', 'women_sc_st']).optional(),
});

const vision2047ArgsSchema = z.object({
  pathway: z
    .enum(['baseline_trend', 'swarna_andhra_2047', 'convergence_first', 'climate_constrained'])
    .default('swarna_andhra_2047'),
  targetGsdp2047LakhCr: z.coerce.number().min(60).max(350).default(195),
  convergenceTransferIntensity: z.coerce.number().min(0).max(1).optional(),
});

const portfolioOptimizeArgsSchema = z.object({
  totalCapitalCr: z.coerce.number().min(100).max(25_000).default(1500),
  strategy: z
    .enum(['max_sharpe', 'min_variance', 'risk_parity', 'balanced_corridor'])
    .default('max_sharpe'),
  includePolicyIncentives: z.boolean().default(true),
  maxSingleDealPct: z.coerce.number().min(20).max(60).default(32),
});

const logisticsOptimizeArgsSchema = z.object({
  originDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown originDistrictId')
    .default('tirupati'),
  mode: z.enum(['highway_truck', 'rail_intermodal', 'coastal_hybrid']).default('rail_intermodal'),
  commodityProfile: z
    .enum(['agri_aqua', 'auto_electronics', 'pharma_chemicals', 'minerals_steel'])
    .default('auto_electronics'),
  cargoTonnes: z.coerce.number().min(10).max(50_000).default(1200),
  corridorScenario: z
    .enum([
      'baseline',
      'machilipatnam_upgrade',
      'dfc_rail_electrification',
      'vizag_port_congestion',
      'rayalaseema_expressway',
    ])
    .default('baseline'),
});

const dairySimulateArgsSchema = z.object({
  preset: z
    .enum(['baseline', 'white_revolution_2', 'cold_chain_value_add', 'climate_smart_biogas'])
    .default('white_revolution_2'),
  allocationMethod: z.enum(['mandal_weighted', 'agri_area_weighted']).default('mandal_weighted'),
  coldChainTargetPct: z.coerce.number().min(25).max(85).optional(),
  valueAddSharePct: z.coerce.number().min(10).max(60).optional(),
  focusDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown focusDistrictId')
    .optional(),
});

const fiscalFrbmArgsSchema = z.object({
  preset: z
    .enum(['current_baseline', 'frbm_consolidation', 'capex_led_growth', 'revenue_shock_stress'])
    .default('frbm_consolidation'),
  nominalGsdpGrowthPct: z.coerce.number().min(7.5).max(16.0).optional(),
  sgstBuoyancy: z.coerce.number().min(0.85).max(1.5).optional(),
  capexTargetGsdpPct: z.coerce.number().min(1.5).max(6.0).optional(),
  focusDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown focusDistrictId')
    .optional(),
});

const cleanEnergyGridArgsSchema = z.object({
  preset: z
    .enum([
      'baseline_grid',
      'rayalaseema_psp_hub',
      'kakinada_vizag_green_h2',
      'net_zero_industrial_2035',
    ])
    .default('kakinada_vizag_green_h2'),
  solarWindTargetGw: z.coerce.number().min(15).max(85).optional(),
  pumpedHydroGw: z.coerce.number().min(2).max(22).optional(),
  electrolyzerGw: z.coerce.number().min(0.5).max(12).optional(),
  focusDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown focusDistrictId')
    .optional(),
});

const workforceDividendArgsSchema = z.object({
  preset: z
    .enum([
      'status_quo_migration',
      'vizag_amaravati_gcc',
      'corridor_iti_apprenticeship',
      'women_lfpr_demographic_dividend',
    ])
    .default('vizag_amaravati_gcc'),
  targetFemaleLfprPct: z.coerce.number().min(32).max(56).optional(),
  annualUpskillingLakh: z.coerce.number().min(2.0).max(14.0).optional(),
  stemRetentionBoostPct: z.coerce.number().min(0).max(65).optional(),
  focusDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown focusDistrictId')
    .optional(),
});

const waterIrrigationArgsSchema = z.object({
  preset: z
    .enum([
      'baseline_canal',
      'polavaram_interlinking',
      'rayalaseema_micro_horticulture',
      'climate_resilient_basin_2035',
    ])
    .default('polavaram_interlinking'),
  polavaramCompletionPct: z.coerce.number().min(40).max(100).optional(),
  godavariPennaDiversionTmc: z.coerce.number().min(20).max(220).optional(),
  microIrrigationCoveragePct: z.coerce.number().min(25).max(82).optional(),
  monsoonAnomalyPct: z.coerce.number().min(-30).max(15).optional(),
  focusDistrictId: z
    .string()
    .trim()
    .refine((id) => VALID_DISTRICT_IDS.has(id), 'Unknown focusDistrictId')
    .optional(),
});

function resolveDistrictIdFuzzy(raw: string): string {
  const norm = raw.trim().toLowerCase();
  if (VALID_DISTRICT_IDS.has(norm)) return norm;
  const byName = AP_DISTRICTS.find(
    (d) =>
      d.name.toLowerCase() === norm ||
      d.code.toLowerCase() === norm ||
      d.name.toLowerCase().includes(norm)
  );
  return byName?.id ?? norm;
}

export function executeDeterministicAgentTool(
  toolName: string,
  rawArgs: Record<string, unknown> | undefined
): ToolExecutionOutcome {
  const args = rawArgs ?? {};
  const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

  switch (toolName) {
    case 'search_knowledge_base': {
      const parsed = searchArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid search parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }
      const chunks = hybridSearchRag({
        query: parsed.data.query,
        sourceType: parsed.data.sourceType as RagSourceType | undefined,
        topK: parsed.data.topK,
      });
      return {
        name: toolName,
        summary: `Retrieved ${chunks.length} hybrid RAG chunks for "${parsed.data.query.slice(0, 48)}"`,
        data: chunks.map((c) => ({
          chunkId: c.chunkId,
          sourceId: c.sourceId,
          title: c.title,
          hybridScore: c.hybridScore,
          excerpt: c.excerpt,
        })),
        citations: Array.from(new Set(chunks.map((c) => `${c.sourceId}: ${c.title}`))),
      };
    }

    case 'query_district_analytics': {
      const parsed = queryDistrictArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid district query parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }
      let subset = [...analytics];
      if (parsed.data.districtIds && parsed.data.districtIds.length > 0) {
        const resolvedIds = new Set(parsed.data.districtIds.map(resolveDistrictIdFuzzy));
        subset = subset.filter((a) => resolvedIds.has(a.district.id));
      }
      if (parsed.data.region) {
        subset = subset.filter((a) => a.district.region === parsed.data.region);
      }

      const sortBy = parsed.data.sortBy;
      subset.sort((a, b) => {
        if (sortBy === 'deiScore') return b.deiScore - a.deiScore;
        if (sortBy === 'compositeRiskScore') return b.compositeRiskScore - a.compositeRiskScore;
        return b.district[sortBy] - a.district[sortBy];
      });

      const rows = subset.slice(0, parsed.data.limit).map((a) => ({
        districtId: a.district.id,
        name: a.district.name,
        region: a.district.region,
        gddpCurrentCr: a.district.gddpCurrentCr,
        nddpCurrentCr: a.district.nddpCurrentCr,
        perCapitaIncomeRs: a.district.perCapitaIncomeRs,
        realGrowthPct: a.district.realGrowthPct,
        deiScore: a.deiScore,
        rank: a.rank,
        devClass: a.devClass,
        sectorSharesPct: {
          agriculture: a.district.agricultureSharePct,
          industry: a.district.industrySharePct,
          services: a.district.servicesSharePct,
        },
        diversificationScore: a.diversificationScore,
        compositeRiskScore: a.compositeRiskScore,
        riskLevel: a.riskLevel,
        corridorTag: a.district.corridorTag,
      }));

      return {
        name: toolName,
        summary: `Queried ${rows.length} district baseline record(s) sorted by ${sortBy}`,
        data: rows,
        citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
      };
    }

    case 'compute_gis_catchment': {
      const normalized = {
        ...args,
        districtId: typeof args.districtId === 'string' ? resolveDistrictIdFuzzy(args.districtId) : args.districtId,
      };
      const parsed = gisCatchmentArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid GIS catchment parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }
      const { districtId, radiusKm } = parsed.data;
      const originGeo = AP_DISTRICT_GEO[districtId];
      const originRec = AP_DISTRICTS.find((d) => d.id === districtId)!;

      const nearbyInfra = AP_INFRASTRUCTURE_NODES.map((node) => {
        const coords = AP_HUB_LATLNG[node.id];
        if (!coords || !originGeo) return null;
        const distKm = Number(haversineKm(originGeo.latLng[0], originGeo.latLng[1], coords[0], coords[1]).toFixed(1));
        return { id: node.id, name: node.name, type: node.type, distanceKm: distKm, capacityNote: node.capacityNote };
      })
        .filter((x): x is NonNullable<typeof x> => x !== null && x.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      const nearbyDistricts = AP_DISTRICTS.filter((d) => d.id !== districtId)
        .map((d) => {
          const geo = AP_DISTRICT_GEO[d.id];
          if (!geo || !originGeo) return null;
          const distKm = Number(haversineKm(originGeo.latLng[0], originGeo.latLng[1], geo.latLng[0], geo.latLng[1]).toFixed(1));
          return { districtId: d.id, name: d.name, region: d.region, distanceKm: distKm, gddpCurrentCr: d.gddpCurrentCr };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null && x.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm);

      return {
        name: toolName,
        summary: `${originRec.name} (${radiusKm} km WGS84 Haversine): ${nearbyInfra.length} infra nodes, ${nearbyDistricts.length} districts`,
        data: {
          originDistrict: originRec.name,
          originLatLng: originGeo?.latLng,
          radiusKm,
          nearbyInfrastructure: nearbyInfra,
          nearbyDistricts,
        },
        citations: ['DS-007: Survey of India & AP Reorganisation Boundaries', 'DS-008: OpenStreetMap & APMB Infrastructure Layers'],
      };
    }

    case 'run_investment_dcf': {
      const normalized = {
        ...args,
        districtId: typeof args.districtId === 'string' ? resolveDistrictIdFuzzy(args.districtId) : args.districtId,
      };
      const parsed = investmentDcfArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid DCF financial parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }
      const sector = INVESTMENT_SECTORS.find((s) => s.id === parsed.data.sectorId)!;
      const district = AP_DISTRICTS.find((d) => d.id === parsed.data.districtId)!;
      const input = {
        ...sector.defaultProject,
        districtId: district.id,
        capexCr: parsed.data.capexCr ?? sector.defaultProject.capexCr,
        annualRevenueCr: parsed.data.annualRevenueCr ?? sector.defaultProject.annualRevenueCr,
        annualOpexCr: parsed.data.annualOpexCr ?? sector.defaultProject.annualOpexCr,
        discountRatePct: parsed.data.discountRatePct ?? sector.defaultProject.discountRatePct,
      };
      const fin = computeFinancialFeasibility(input);

      return {
        name: toolName,
        summary: `${sector.name} in ${district.name}: NPV ₹${fin.npvCr} Cr · IRR ${fin.irrPct ?? 'N/A'}% · DSCR ${fin.avgDscr}x`,
        data: {
          districtName: district.name,
          sectorName: sector.name,
          assumptions: {
            capexCr: input.capexCr,
            annualRevenueCr: input.annualRevenueCr,
            annualOpexCr: input.annualOpexCr,
            discountRatePct: input.discountRatePct,
            projectLifeYears: input.projectLifeYears,
          },
          valuation: {
            npvCr: fin.npvCr,
            projectIrrPct: fin.irrPct,
            simplePaybackYears: fin.simplePaybackYears,
            discountedPaybackYears: fin.discountedPaybackYears,
            operatingMarginPct: fin.operatingMarginPct,
            avgAfterTaxDscr: fin.avgDscr,
            roiPct: fin.roiPct,
          },
        },
        citations: ['METH-FIN-03: Investment Project Finance DCF & DSCR Model'],
      };
    }

    case 'run_ml_and_forecast_diagnostic': {
      const normalized = {
        ...args,
        districtId: typeof args.districtId === 'string' ? resolveDistrictIdFuzzy(args.districtId) : args.districtId,
      };
      const parsed = mlDiagArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid ML diagnostic parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }
      const district = AP_DISTRICTS.find((d) => d.id === parsed.data.districtId)!;
      const ets = runDistrictEtsWalkForward(district, parsed.data.horizonYears);
      const clfShap = runClassificationAndShap(analytics, 4, 2026);
      const iso = runIsolationForest(analytics, 64, 2026);

      const shapExp = clfShap.districtShap[district.id];
      const isoScore = iso.scoresByDistrict[district.id];
      const finalPt = ets.series[ets.series.length - 1];

      return {
        name: toolName,
        summary: `${district.name} ETS MAPE ${ets.backtestMapePct}% (${finalPt.year}: ₹${finalPt.forecastCr} Cr) · iForest ${isoScore.anomalyScore}`,
        data: {
          districtName: district.name,
          etsWalkForward: {
            model: ets.modelName,
            alpha: ets.alpha,
            beta: ets.beta,
            phi: ets.phi,
            backtestMapePct: ets.backtestMapePct,
            naiveDriftMapePct: ets.naiveDriftMapePct,
            backtestMaeCr: ets.backtestMaeCr,
            horizonYear: finalPt.year,
            pointForecastCr: finalPt.forecastCr,
            interval95Cr: [finalPt.lower95Cr, finalPt.upper95Cr],
          },
          shapAttribution: {
            basePhi0: shapExp.baseValuePhi0,
            predictedDei: shapExp.predictedDei,
            actualDei: shapExp.actualDei,
            topDrivers: shapExp.contributions.slice(0, 5),
          },
          isolationForest: {
            anomalyScore: isoScore.anomalyScore,
            isOutlier: isoScore.isOutlier,
            driverFeature: isoScore.driverFeature,
            driverZScore: isoScore.driverZScore,
          },
        },
        citations: ['METH-ML-02: Phase 4 Trained ML, SHAP & ETS Backtesting Engine'],
      };
    }

    case 'optimize_state_budget': {
      const parsed = optimizeBudgetArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid statewide budget optimization parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const opt = optimizeStateCapitalAllocation(analytics, {
        totalBudgetCr: parsed.data.totalBudgetCr,
        strategy: parsed.data.strategy as AllocationStrategy,
        equityWeight: parsed.data.equityWeight,
      });

      return {
        name: toolName,
        summary: `Optimized ₹${opt.totalBudgetCr.toLocaleString('en-IN')} Cr (${opt.strategy}): +₹${Math.round(opt.totalIncrementalGddpCr).toLocaleString('en-IN')} Cr 5-yr GDDP · BCR ${opt.portfolioBcr}x · Gini -${opt.giniReductionBps} bps`,
        data: {
          totalBudgetCr: opt.totalBudgetCr,
          strategy: opt.strategy,
          effectiveEquityWeight: opt.effectiveEquityWeight,
          totalIncrementalGddpCr: opt.totalIncrementalGddpCr,
          portfolioBcr: opt.portfolioBcr,
          totalEstimatedJobs: opt.totalEstimatedJobs,
          baselinePciGini: opt.baselinePciGini,
          postAllocationPciGini: opt.postAllocationPciGini,
          giniReductionBps: opt.giniReductionBps,
          regionalSummary: opt.regionalSummary,
          top8DistrictAllocations: opt.allocations.slice(0, 8).map((r) => ({
            districtName: r.districtName,
            region: r.region,
            allocatedCr: r.allocatedCr,
            budgetSharePct: r.budgetSharePct,
            projected5YrDeltaGddpCr: r.projected5YrDeltaGddpCr,
            benefitCostRatio: r.benefitCostRatio,
            projectedPciUpliftRs: r.projectedPciUpliftRs,
            estimatedJobs: r.estimatedJobs,
          })),
        },
        citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
      };
    }

    case 'run_macro_stress_test': {
      const parsed = macroStressArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid macro stress-test parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const st = runMacroShockStressTest(analytics, {
        preset: parsed.data.preset as ShockPresetId,
        targetRegion: parsed.data.targetRegion,
        spatialContagionRho: parsed.data.spatialContagionRho,
      });

      return {
        name: toolName,
        summary: `Stress test (${st.preset}): ₹${Math.round(st.totalGddpAtRiskCr).toLocaleString('en-IN')} Cr GDDP at risk (${st.stateGddpLossPct}%) · Spillover ${st.spilloverSharePct}% · Relief ₹${Math.round(st.totalReliefPackageCr).toLocaleString('en-IN')} Cr`,
        data: {
          preset: st.preset,
          totalDirectLossCr: st.totalDirectLossCr,
          totalSpilloverLossCr: st.totalSpilloverLossCr,
          totalGddpAtRiskCr: st.totalGddpAtRiskCr,
          stateGddpLossPct: st.stateGddpLossPct,
          spilloverSharePct: st.spilloverSharePct,
          totalReliefPackageCr: st.totalReliefPackageCr,
          avgRecoveryMonths: st.avgRecoveryMonths,
          regionalSummary: st.regionalSummary,
          top8ExposedDistricts: st.districts.slice(0, 8).map((d) => ({
            districtName: d.districtName,
            region: d.region,
            directLossCr: d.directLossCr,
            spilloverLossCr: d.spilloverLossCr,
            totalLossCr: d.totalLossCr,
            totalLossPct: d.totalLossPct,
            severityTier: d.severityTier,
            recoveryMonths: d.recoveryMonths,
            reliefNeedCr: d.reliefNeedCr,
          })),
        },
        citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
      };
    }

    case 'evaluate_policy_incentives': {
      const normalized = {
        ...args,
        districtId:
          typeof args.districtId === 'string'
            ? resolveDistrictIdFuzzy(args.districtId)
            : args.districtId,
      };
      const parsed = policyIncentiveArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid AP policy incentive evaluation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const ev = evaluatePolicyIncentiveRoi(analytics, {
        districtId: parsed.data.districtId,
        sectorId: parsed.data.sectorId,
        capexCr: parsed.data.capexCr,
        enterpriseTier: parsed.data.enterpriseTier as EnterpriseTier | undefined,
        socialPriority: parsed.data.socialPriority as SocialPriority | undefined,
      });

      const policyCitations = ev.policyItems.map((p) => `${p.policyId}: ${p.title}`);

      return {
        name: toolName,
        summary: `${ev.sectorName} in ${ev.districtName} (₹${ev.capexCr} Cr): Incentives ₹${ev.totalIncentivePvCr} Cr (${ev.subsidyShareOfCapexPct}% CAPEX) · IRR ${ev.preIncentive.irrPct ?? 'N/A'}% → ${ev.postIncentive.irrPct ?? 'N/A'}% (+${ev.irrUpliftBps} bps) · Treasury BCR ${ev.fiscalBcr}x`,
        data: {
          districtName: ev.districtName,
          corridorName: ev.corridorName,
          sectorName: ev.sectorName,
          capexCr: ev.capexCr,
          enterpriseTier: ev.enterpriseTier,
          iosScore: ev.iosScore,
          bankabilityVerdict: ev.bankabilityVerdict,
          totalIncentivePvCr: ev.totalIncentivePvCr,
          subsidyShareOfCapexPct: ev.subsidyShareOfCapexPct,
          preNpvCr: ev.preIncentive.npvCr,
          postNpvCr: ev.postIncentive.npvCr,
          npvUpliftCr: ev.npvUpliftCr,
          preIrrPct: ev.preIncentive.irrPct,
          postIrrPct: ev.postIncentive.irrPct,
          irrUpliftBps: ev.irrUpliftBps,
          fiscalBcr: ev.fiscalBcr,
          treasuryPaybackYears: ev.treasuryPaybackYears,
          estimatedDirectJobs: ev.estimatedDirectJobs,
          policyItems: ev.policyItems,
          top5CorridorDistricts: ev.districtRankings.slice(0, 5).map((r) => ({
            rank: r.rank,
            districtName: r.districtName,
            corridorName: r.corridorName,
            postIrrPct: r.postIrrPct,
            subsidyShareOfCapexPct: r.subsidyShareOfCapexPct,
            fiscalBcr: r.fiscalBcr,
            compositeSiteScore: r.compositeSiteScore,
          })),
        },
        citations:
          policyCitations.length > 0
            ? policyCitations
            : ['METH-FIN-03: Investment Project Finance DCF & DSCR Model'],
      };
    }

    case 'simulate_swarna_andhra_2047': {
      const parsed = vision2047ArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid Swarna Andhra 2047 simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const sim = simulateSwarnaAndhra2047(analytics, {
        pathway: parsed.data.pathway as Vision2047Pathway,
        targetGsdp2047LakhCr: parsed.data.targetGsdp2047LakhCr,
        convergenceTransferIntensity: parsed.data.convergenceTransferIntensity,
      });

      return {
        name: toolName,
        summary: `Swarna Andhra @ 2047 (${sim.pathwayLabel}): 2047 GSDP ₹${sim.gsdp2047LakhCr} Lakh Cr ($${sim.gsdp2047UsdTrillion}T · ${sim.targetAchievementPct}% of target) · Implied CAGR ${sim.impliedStateCagrPct}% · PCI Gini ${sim.gini2025} → ${sim.gini2047}`,
        data: {
          pathway: sim.pathway,
          pathwayLabel: sim.pathwayLabel,
          gsdp2025LakhCr: sim.gsdp2025LakhCr,
          gsdp2034LakhCr: sim.gsdp2034LakhCr,
          gsdp2047LakhCr: sim.gsdp2047LakhCr,
          gsdp2047UsdTrillion: sim.gsdp2047UsdTrillion,
          targetGsdp2047LakhCr: sim.targetGsdp2047LakhCr,
          targetAchievementPct: sim.targetAchievementPct,
          impliedStateCagrPct: sim.impliedStateCagrPct,
          requiredStateCagrPct: sim.requiredStateCagrPct,
          pci2025Rs: sim.pci2025Rs,
          pci2047Rs: sim.pci2047Rs,
          pci2047Usd: sim.pci2047Usd,
          yearCrosses1TrillionUsd: sim.yearCrosses1TrillionUsd,
          yearCrosses2TrillionUsd: sim.yearCrosses2TrillionUsd,
          gini2025: sim.gini2025,
          gini2047: sim.gini2047,
          giniChangeBps: sim.giniChangeBps,
          betaConvergenceSlope: sim.betaConvergenceSlope,
          structuralShift2025To2047: sim.structuralShift2025To2047,
          regionalSummary: sim.regionalSummary,
          top6Districts2047: sim.districts.slice(0, 6).map((d) => ({
            rank2047: d.rank2047,
            districtName: d.districtName,
            region: d.region,
            gddp2047Cr: d.gddp2047Cr,
            pci2047Rs: d.pci2047Rs,
            impliedCagrPct: d.impliedCagrPct,
          })),
        },
        citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
      };
    }

    case 'optimize_investment_portfolio': {
      const parsed = portfolioOptimizeArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid AP investment portfolio optimization parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const port = optimizeApInvestmentPortfolio(analytics, {
        totalCapitalCr: parsed.data.totalCapitalCr,
        strategy: parsed.data.strategy as PortfolioStrategy,
        includePolicyIncentives: parsed.data.includePolicyIncentives,
        maxSingleDealPct: parsed.data.maxSingleDealPct,
        simulations: 1500,
      });

      return {
        name: toolName,
        summary: `AP Portfolio (${port.strategyLabel}, ₹${port.totalCapitalCr.toLocaleString('en-IN')} Cr): Expected IRR ${port.expectedPortfolioIrrPct}% · Vol ${port.portfolioVolatilityPct}% · Sharpe ${port.sharpeRatio} · CVaR-95% ${port.cvar95IrrPct}% · Diversification ${port.diversificationRatio}x`,
        data: {
          strategy: port.strategy,
          strategyLabel: port.strategyLabel,
          totalCapitalCr: port.totalCapitalCr,
          includePolicyIncentives: port.includePolicyIncentives,
          expectedPortfolioIrrPct: port.expectedPortfolioIrrPct,
          portfolioVolatilityPct: port.portfolioVolatilityPct,
          sharpeRatio: port.sharpeRatio,
          diversificationRatio: port.diversificationRatio,
          var95IrrPct: port.var95IrrPct,
          cvar95IrrPct: port.cvar95IrrPct,
          probBeatHurdlePct: port.probBeatHurdlePct,
          corridorHhi: port.corridorHhi,
          estimatedTotalDirectJobs: port.estimatedTotalDirectJobs,
          allocations: port.allocations.map((a) => ({
            label: a.label,
            districtName: a.districtName,
            corridorName: a.corridorName,
            weightPct: a.weightPct,
            allocatedCapitalCr: a.allocatedCapitalCr,
            expectedIrrPct: a.expectedIrrPct,
            riskContributionPct: a.riskContributionPct,
          })),
        },
        citations: ['METH-FIN-03: Investment Project Finance DCF & DSCR Model', 'POL-IND-2024: Andhra Pradesh Industrial Development Policy 4.0 (2024–2029)'],
      };
    }

    case 'optimize_freight_logistics': {
      const normalized = {
        ...args,
        originDistrictId:
          typeof args.originDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.originDistrictId)
            : args.originDistrictId,
      };
      const parsed = logisticsOptimizeArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid freight logistics optimization parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const log = optimizeLogisticsNetwork(analytics, {
        originDistrictId: parsed.data.originDistrictId,
        mode: parsed.data.mode as FreightMode,
        commodityProfile: parsed.data.commodityProfile as CommodityProfile,
        cargoTonnes: parsed.data.cargoTonnes,
        corridorScenario: parsed.data.corridorScenario as CorridorScenarioId,
      });

      return {
        name: toolName,
        summary: `${log.originDistrictName} → ${log.optimalPortName} (${log.optimalRouteDistanceKm} km · ${log.modeLabel}): ₹${log.originCostPerTonneRs}/t · ${log.originTransitHours}h · ${log.originCo2KgPerTonne} kg CO2/t · Rail shift saves ₹${log.railShiftAnnualSavingsCr} Cr/yr`,
        data: {
          originDistrictName: log.originDistrictName,
          optimalPortName: log.optimalPortName,
          optimalRouteDistanceKm: log.optimalRouteDistanceKm,
          optimalRouteDistrictNames: log.optimalRouteDistrictNames,
          mode: log.mode,
          corridorScenario: log.corridorScenario,
          originCostPerTonneRs: log.originCostPerTonneRs,
          originTotalShipmentCostLakhRs: log.originTotalShipmentCostLakhRs,
          originTransitHours: log.originTransitHours,
          originCo2KgPerTonne: log.originCo2KgPerTonne,
          modeComparisons: log.modeComparisons,
          stateAnnualFreightBillCr: log.stateAnnualFreightBillCr,
          stateAnnualCo2Kt: log.stateAnnualCo2Kt,
          railShiftAnnualSavingsCr: log.railShiftAnnualSavingsCr,
          railShiftAnnualCo2SavedKt: log.railShiftAnnualCo2SavedKt,
          ports: log.ports.map((p) => ({
            name: p.name,
            hinterlandSharePct: p.hinterlandSharePct,
            shareShiftBps: p.shareShiftBps,
            capturedTonnageMtpa: p.capturedTonnageMtpa,
            capacityUtilizationPct: p.capacityUtilizationPct,
            primaryDistrictCount: p.primaryDistrictCount,
          })),
        },
        citations: [
          'DS-008: OpenStreetMap & APMB Infrastructure Layers',
          'POL-MAR-2024: Andhra Pradesh Maritime & Port-Led Development Policy',
        ],
      };
    }

    case 'simulate_dairy_value_chain': {
      const normalized = {
        ...args,
        focusDistrictId:
          typeof args.focusDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.focusDistrictId)
            : args.focusDistrictId,
      };
      const parsed = dairySimulateArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid dairy value-chain simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const sim = simulateDairyValueChain(analytics, {
        preset: parsed.data.preset as DairyStrategyPreset,
        allocationMethod: parsed.data.allocationMethod as CrosswalkAllocationMethod,
        coldChainTargetPct: parsed.data.coldChainTargetPct,
        valueAddSharePct: parsed.data.valueAddSharePct,
        focusDistrictId: parsed.data.focusDistrictId,
      });

      return {
        name: toolName,
        summary: `AP Dairy (${sim.presetLabel}): 2035 Milk ${sim.projected2035MilkMmt} MMT (+${sim.milkOutputGainPct}%) · Dairy GVA ₹${sim.projected2035DairyGvaCr.toLocaleString('en-IN')} Cr · POL-FP-2024 Subsidy ₹${sim.totalPolicyFpSubsidyCr} Cr · Biogas -${sim.annualCo2eAbatedKt} kt CO2e/yr`,
        data: {
          preset: sim.preset,
          presetLabel: sim.presetLabel,
          allocationMethod: sim.allocationMethod,
          conservationDeltaHead: sim.conservationDeltaHead,
          baseline2025MilkMmt: sim.baseline2025MilkMmt,
          projected2035MilkMmt: sim.projected2035MilkMmt,
          milkOutputGainPct: sim.milkOutputGainPct,
          projected2035DairyGvaCr: sim.projected2035DairyGvaCr,
          dairyGvaGainCr: sim.dairyGvaGainCr,
          totalColdChainCapexCr: sim.totalColdChainCapexCr,
          totalPolicyFpSubsidyCr: sim.totalPolicyFpSubsidyCr,
          annualSpoilageAvoidedMillionLitres: sim.annualSpoilageAvoidedMillionLitres,
          annualCo2eAbatedKt: sim.annualCo2eAbatedKt,
          estimatedFarmerIncomeUpliftRsPerYr: sim.estimatedFarmerIncomeUpliftRsPerYr,
          focusDistrict: sim.focusDistrict,
          top6MilkDistricts2035: sim.districts.slice(0, 6).map((d) => ({
            districtName: d.districtName,
            region: d.region,
            projected2035MilkLlpd: d.projected2035MilkLlpd,
            unorganizedSurplusLlpd: d.unorganizedSurplusLlpd,
            recommendedBmcUnits: d.recommendedBmcUnits,
            coldChainCapexCr: d.coldChainCapexCr,
            plantSitingPriorityScore: d.plantSitingPriorityScore,
          })),
        },
        citations: [
          'DS-004: 20th Livestock Census (2019)',
          'POL-FP-2024: AP Food Processing Policy 4.0 (2024–2029)',
        ],
      };
    }

    case 'simulate_state_fiscal_frbm': {
      const normalized = {
        ...args,
        focusDistrictId:
          typeof args.focusDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.focusDistrictId)
            : args.focusDistrictId,
      };
      const parsed = fiscalFrbmArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid fiscal FRBM simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const fis = simulateFiscalSustainability(analytics, {
        preset: parsed.data.preset as FiscalPresetId,
        nominalGsdpGrowthPct: parsed.data.nominalGsdpGrowthPct,
        sgstBuoyancy: parsed.data.sgstBuoyancy,
        capexTargetGsdpPct: parsed.data.capexTargetGsdpPct,
        focusDistrictId: parsed.data.focusDistrictId,
      });

      return {
        name: toolName,
        summary: `AP Fiscal FRBM (${fis.presetLabel}): Debt/GSDP ${fis.debtToGsdp2025Pct}% → ${fis.debtToGsdp2035Pct}% · 2035 Fiscal Deficit ${fis.fiscalDeficit2035PctGsdp}% · IP/RR ${fis.interestToRevenue2035Pct}% · Safe Capex Headroom ₹${fis.safeAnnualCapexHeadroomCr.toLocaleString('en-IN')} Cr/yr`,
        data: {
          preset: fis.preset,
          presetLabel: fis.presetLabel,
          frbmStatusLabel: fis.frbmStatusLabel,
          frbmCompliantYearsCount: fis.frbmCompliantYearsCount,
          debtToGsdp2025Pct: fis.debtToGsdp2025Pct,
          debtToGsdp2035Pct: fis.debtToGsdp2035Pct,
          debtRatioChangeBps: fis.debtRatioChangeBps,
          fiscalDeficit2035PctGsdp: fis.fiscalDeficit2035PctGsdp,
          revenueDeficit2035PctGsdp: fis.revenueDeficit2035PctGsdp,
          interestToRevenue2035Pct: fis.interestToRevenue2035Pct,
          ownTaxCagrPct: fis.ownTaxCagrPct,
          safeAnnualCapexHeadroomCr: fis.safeAnnualCapexHeadroomCr,
          focusDistrict: fis.focusDistrict,
          top6OwnTaxDistricts: fis.districts.slice(0, 6).map((d) => ({
            districtName: d.districtName,
            totalOwnRevenue2025Cr: d.totalOwnRevenue2025Cr,
            projectedOwnRevenue2035Cr: d.projectedOwnRevenue2035Cr,
            ownRevenueShareOfStatePct: d.ownRevenueShareOfStatePct,
            taxToGddpPct: d.taxToGddpPct,
          })),
        },
        citations: ['DS-001: AP Socio-Economic Analytical Baseline (2024–25)'],
      };
    }

    case 'simulate_clean_energy_grid': {
      const normalized = {
        ...args,
        focusDistrictId:
          typeof args.focusDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.focusDistrictId)
            : args.focusDistrictId,
      };
      const parsed = cleanEnergyGridArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid clean energy grid simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const en = simulateCleanEnergyGrid(analytics, {
        preset: parsed.data.preset as CleanEnergyPresetId,
        solarWindTargetGw: parsed.data.solarWindTargetGw,
        pumpedHydroGw: parsed.data.pumpedHydroGw,
        electrolyzerGw: parsed.data.electrolyzerGw,
        focusDistrictId: parsed.data.focusDistrictId,
      });

      return {
        name: toolName,
        summary: `AP Clean Energy Grid (${en.presetLabel}): 2035 RE ${en.reShare2035Pct}% · Curtailment ${en.curtailment2035Pct}% · LCOH $${en.lcohUsdPerKg}/kg · ${en.greenAmmoniaMmtpa} MMTPA Green NH3 · CO2e -${en.annualCo2eAbated2035Mt} MT/yr · Shock Shield -${en.energyShockShieldPct}%`,
        data: {
          preset: en.preset,
          presetLabel: en.presetLabel,
          gridReadinessStatus: en.gridReadinessStatus,
          reShare2025Pct: en.reShare2025Pct,
          reShare2035Pct: en.reShare2035Pct,
          curtailment2035Pct: en.curtailment2035Pct,
          industrialTariff2035RsKwh: en.industrialTariff2035RsKwh,
          tariffReductionPct: en.tariffReductionPct,
          lcohUsdPerKg: en.lcohUsdPerKg,
          greenH2OutputKtYr: en.greenH2OutputKtYr,
          greenAmmoniaMmtpa: en.greenAmmoniaMmtpa,
          greenExportValueCrYr: en.greenExportValueCrYr,
          annualCo2eAbated2035Mt: en.annualCo2eAbated2035Mt,
          cbamTariffSavingsCrYr: en.cbamTariffSavingsCrYr,
          totalCleanCapexLakhCr: en.totalCleanCapexLakhCr,
          totalPolCeWaiverCr: en.totalPolCeWaiverCr,
          energyShockShieldPct: en.energyShockShieldPct,
          focusDistrict: en.focusDistrict,
          top6CleanEnergyDistricts: en.districts.slice(0, 6).map((d) => ({
            districtName: d.districtName,
            archetype: d.archetype,
            solarWindGw: d.solarWindGw,
            pumpedHydroGw: d.pumpedHydroGw,
            electrolyzerMw: d.electrolyzerMw,
            cleanEnergyCapexCr: d.cleanEnergyCapexCr,
            annualCo2eAbatedKt: d.annualCo2eAbatedKt,
          })),
        },
        citations: [
          'POL-CE-2024: Andhra Pradesh Integrated Clean Energy Policy 4.0 (2024–2029)',
          'DS-001: AP Socio-Economic Analytical Baseline (2024–25)',
        ],
      };
    }

    case 'simulate_workforce_skill_dividend': {
      const normalized = {
        ...args,
        focusDistrictId:
          typeof args.focusDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.focusDistrictId)
            : args.focusDistrictId,
      };
      const parsed = workforceDividendArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid workforce skill dividend simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const wf = simulateWorkforceDividend(analytics, {
        preset: parsed.data.preset as WorkforcePresetId,
        targetFemaleLfprPct: parsed.data.targetFemaleLfprPct,
        annualUpskillingLakh: parsed.data.annualUpskillingLakh,
        stemRetentionBoostPct: parsed.data.stemRetentionBoostPct,
        focusDistrictId: parsed.data.focusDistrictId,
      });

      return {
        name: toolName,
        summary: `AP Workforce Dividend (${wf.presetLabel}): ${wf.totalFormalJobs10YrLakh}L 10-yr formal jobs · Female LFPR ${wf.femaleLfpr2035Pct}% · STEM Retention ${wf.stemRetention2035Pct}% · 2035 Dividend ₹${wf.annualGsdpDividend2035Cr.toLocaleString('en-IN')} Cr/yr · Fiscal ROI ${wf.skillingFiscalRoiMultiple}x`,
        data: {
          preset: wf.preset,
          presetLabel: wf.presetLabel,
          dividendStatus: wf.dividendStatus,
          femaleLfpr2025Pct: wf.femaleLfpr2025Pct,
          femaleLfpr2035Pct: wf.femaleLfpr2035Pct,
          stemRetention2035Pct: wf.stemRetention2035Pct,
          totalFormalJobs10YrLakh: wf.totalFormalJobs10YrLakh,
          annualGsdpDividend2035Cr: wf.annualGsdpDividend2035Cr,
          cumulativeGsdpDividendLakhCr: wf.cumulativeGsdpDividendLakhCr,
          skillingFiscalRoiMultiple: wf.skillingFiscalRoiMultiple,
          avgTalentReadinessScore: wf.avgTalentReadinessScore,
          avgMetroWageArbitragePct: wf.avgMetroWageArbitragePct,
          focusDistrict: wf.focusDistrict,
          top6TalentDistricts: wf.districts.slice(0, 6).map((d) => ({
            districtName: d.districtName,
            talentArchetype: d.talentArchetype,
            talentReadinessScore: d.talentReadinessScore,
            annualStemGradsK: d.annualStemGradsK,
            annualItiTechsK: d.annualItiTechsK,
            metroCostArbitragePct: d.metroCostArbitragePct,
            bestMatchedSectorId: d.bestMatchedSectorId,
          })),
        },
        citations: [
          'POL-IT-2024: AP IT, Global Capability Centres & Electronics Policy',
          'POL-MSME-2024: AP MSME & Entrepreneur Development Policy (One Family–One Entrepreneur)',
          'DS-001: AP Socio-Economic Analytical Baseline (2024–25)',
        ],
      };
    }

    case 'simulate_water_irrigation_basin': {
      const normalized = {
        ...args,
        focusDistrictId:
          typeof args.focusDistrictId === 'string'
            ? resolveDistrictIdFuzzy(args.focusDistrictId)
            : args.focusDistrictId,
      };
      const parsed = waterIrrigationArgsSchema.safeParse(normalized);
      if (!parsed.success) {
        return {
          name: toolName,
          summary: 'Invalid river-basin water and irrigation simulation parameters.',
          data: { error: parsed.error.issues[0]?.message ?? 'Invalid arguments' },
          citations: [],
        };
      }

      const wat = simulateWaterIrrigationBasin(analytics, {
        preset: parsed.data.preset as WaterIrrigationPresetId,
        polavaramCompletionPct: parsed.data.polavaramCompletionPct,
        godavariPennaDiversionTmc: parsed.data.godavariPennaDiversionTmc,
        microIrrigationCoveragePct: parsed.data.microIrrigationCoveragePct,
        monsoonAnomalyPct: parsed.data.monsoonAnomalyPct,
        focusDistrictId: parsed.data.focusDistrictId,
      });

      return {
        name: toolName,
        summary: `AP Water & Basin (${wat.presetLabel}): ${wat.totalWaterSecuredTmc} TMCft secured · GW Stage ${wat.groundwaterStage2035Pct}% · Drought-Safe ${wat.droughtSafeCroppedAreaPct}% · Farm Income ₹${wat.avgFarmIncome2035LakhHa}L/ha · Agri GVA +₹${wat.agriGvaUplift2035Cr.toLocaleString('en-IN')} Cr/yr`,
        data: {
          preset: wat.preset,
          presetLabel: wat.presetLabel,
          basinSecurityStatus: wat.basinSecurityStatus,
          totalWaterSecuredTmc: wat.totalWaterSecuredTmc,
          microWaterSavedTmc: wat.microWaterSavedTmc,
          groundwaterStage2025Pct: wat.groundwaterStage2025Pct,
          groundwaterStage2035Pct: wat.groundwaterStage2035Pct,
          droughtSafeCroppedAreaPct: wat.droughtSafeCroppedAreaPct,
          avgFarmIncome2035LakhHa: wat.avgFarmIncome2035LakhHa,
          farmIncomeGainPct: wat.farmIncomeGainPct,
          agriGvaUplift2035Cr: wat.agriGvaUplift2035Cr,
          basinSummary: wat.basinSummary,
          focusDistrict: wat.focusDistrict,
          top6BasinDistricts: wat.districts.slice(0, 6).map((d) => ({
            districtName: d.districtName,
            basin: d.basin,
            waterSecuredTmc: d.waterSecuredTmc,
            projected2035IrrigatedPct: d.projected2035IrrigatedPct,
            groundwaterStagePct: d.groundwaterStagePct,
            agriGvaUpliftCr: d.agriGvaUpliftCr,
            flagshipCropCluster: d.flagshipCropCluster,
          })),
        },
        citations: [
          'DS-002: AP Directorate of Economics & Statistics (DES)',
          'POL-FP-2024: AP Food Processing Policy 4.0 (2024–2029)',
        ],
      };
    }

    default:
      return {
        name: toolName,
        summary: `Unknown analytical tool "${toolName}".`,
        data: { error: `Tool "${toolName}" is not registered.` },
        citations: [],
      };
  }
}
