import { AP_DISTRICTS } from '../data/apDistricts';
import { AP_DISTRICT_GEO } from '../data/apGeoJson';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../utils/analytics';
import {
  computeDistrictAccessibilityReport,
  DEFAULT_ACCESSIBILITY_WEIGHTS,
  extractBaselineInfrastructureFacilities,
} from './accessibilityEngine';
import { GisQualityEngine } from './gisQualityEngine';
import type {
  CrossWorkspaceDistrictComparison,
  DistrictSpatialContext,
  GeographicFilterCriteria,
  StatewideSpatialSummary,
  WorkspaceGisDependency,
} from './spatialContextTypes';
import {
  computeGetisOrdGiStar,
  computeLocalMoransI,
  extractDistrictIndicatorSeries,
} from './spatialStats';
import { buildDistanceSpatialWeights } from './spatialWeights';

export const WORKSPACE_GIS_INTEGRATION_MATRIX: WorkspaceGisDependency[] = [
  {
    workspaceId: 'executive',
    workspaceName: 'Executive Power BI',
    geographicDependencies: ['26 districts', '3 macro-regions'],
    existingIndicators: ['GDDP', 'NDDP', 'PCI', 'DEI', 'Sector GVA'],
    districtIdentifierSupport: 'statewide-and-26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['Statewide hotspot summary', 'District KPI spatial context', 'GIS quality score'],
    missingDataDependencies: ['Official SoI district boundaries', '679 mandal polygons'],
  },
  {
    workspaceId: 'compare',
    workspaceName: 'District Comparator',
    geographicDependencies: ['26 districts'],
    existingIndicators: ['GDDP', 'NDDP', 'PCI', 'DEI', 'Agriculture', 'Risk', 'Accessibility'],
    districtIdentifierSupport: '26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['LISA cluster comparison', 'Straight-line hub proximity', 'Missing livestock disclosure'],
    missingDataDependencies: ['26-district disaggregated livestock census'],
  },
  {
    workspaceId: 'gis',
    workspaceName: 'GIS & Spatial Map',
    geographicDependencies: ['26 district rings (illustrative)', '9 infrastructure hubs'],
    existingIndicators: ['DEI', 'GDDP', 'NDDP', 'PCI', 'Agriculture', 'Accessibility', 'Investment', 'Risk'],
    districtIdentifierSupport: '26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['Core Leaflet choropleth', 'LISA/Gi*', 'Quality & Ingestion dashboard'],
    missingDataDependencies: ['Official SoI 26-district polygons', '679 mandal polygons', 'Road/rail network graph'],
  },
  {
    workspaceId: 'livestock',
    workspaceName: 'Livestock & Crosswalk',
    geographicDependencies: ['13 pre-2022 districts', '26 current districts crosswalk'],
    existingIndicators: ['2007 vs 2019 Cattle/Buffalo', 'CAGR', 'Density'],
    districtIdentifierSupport: '13-predecessor-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['Crosswalk provenance alignment', 'Explicit 26-district livestock gap disclosure'],
    missingDataDependencies: ['Official 26-district livestock disaggregation', 'District-wise mandal master list'],
  },
  {
    workspaceId: 'digital-twin',
    workspaceName: '2047 Digital Twin',
    geographicDependencies: ['26 districts', 'Statewide projections'],
    existingIndicators: ['2025–2047 GDDP', 'PCI', 'Clean energy', 'Workforce dividend'],
    districtIdentifierSupport: 'statewide-and-26-district',
    provenance: 'ESTIMATED',
    gisIntegrationPoints: ['Baseline district spatial context', 'Explicit simulation/projection labeling'],
    missingDataDependencies: ['Official 2024–25 DES district baseline', 'Corridor spatial footprints'],
  },
  {
    workspaceId: 'investment',
    workspaceName: 'Investment & Monte Carlo',
    geographicDependencies: ['26 districts', 'Ports/Airports/SEZs'],
    existingIndicators: ['FCFF', 'FCFE', 'WACC', 'NPV', 'IRR', 'Monte Carlo CVaR'],
    districtIdentifierSupport: '26-district',
    provenance: 'ESTIMATED',
    gisIntegrationPoints: ['Hub proximity context', 'Spatial concentration disclosure'],
    missingDataDependencies: ['Verified project-level spatial investment CSV'],
  },
  {
    workspaceId: 'capital-optimizer',
    workspaceName: 'Capital Optimizer',
    geographicDependencies: ['26 districts'],
    existingIndicators: ['KKT budget allocation', 'Pareto frontier', 'District ROI'],
    districtIdentifierSupport: '26-district',
    provenance: 'ESTIMATED',
    gisIntegrationPoints: ['Accessibility & spatial cluster overlays', 'Correlation vs causation guard'],
    missingDataDependencies: ['Road travel-time network graph'],
  },
  {
    workspaceId: 'stress-lab',
    workspaceName: 'Shock Stress Lab',
    geographicDependencies: ['26 districts', 'Coastal/Rayalaseema exposure'],
    existingIndicators: ['Composite risk', 'Rainfall variability', 'Shock drawdown'],
    districtIdentifierSupport: '26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['Spatial risk clustering', 'Observed vs model-estimate distinction'],
    missingDataDependencies: ['Official IMD mandal rainfall hazard polygons'],
  },
  {
    workspaceId: 'ml-risk',
    workspaceName: 'ML Lab, SHAP & Risk',
    geographicDependencies: ['26-district adjacency graph'],
    existingIndicators: ['RF', 'GBM', 'PCA', 'K-Means++', 'Isolation Forest', 'SHAP', 'Spatial GCN vs MLP'],
    districtIdentifierSupport: '26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['Spatial contiguity & k-NN weights', 'N=26 sample limitation disclosure'],
    missingDataDependencies: ['679-mandal spatial observations for higher statistical power'],
  },
  {
    workspaceId: 'policy-ai',
    workspaceName: 'Policy & AI Research',
    geographicDependencies: ['26 districts', 'Statewide policy corpus'],
    existingIndicators: ['Hybrid BM25+TF-IDF RAG', 'Deterministic tool outputs'],
    districtIdentifierSupport: 'statewide-and-26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['District spatial context injection', 'Illustrative vs official provenance disclosure'],
    missingDataDependencies: ['Official district-level G.O. spatial attachments'],
  },
  {
    workspaceId: 'policy-roi',
    workspaceName: 'Policy ROI & Corridors',
    geographicDependencies: ['26 districts', 'Industrial corridors (VCIC, CBIC, HBIC)'],
    existingIndicators: ['Incentive NPV', 'Fiscal multiplier', 'Corridor proximity'],
    districtIdentifierSupport: '26-district',
    provenance: 'ESTIMATED',
    gisIntegrationPoints: ['Corridor & SEZ proximity context', 'Provisional accessibility index'],
    missingDataDependencies: ['APIIC industrial park polygon boundaries'],
  },
  {
    workspaceId: 'bi-exports',
    workspaceName: 'BI, Exports & Batch',
    geographicDependencies: ['26 districts', '13 historical livestock districts'],
    existingIndicators: ['Power BI star schema', 'PDF/XLSX exports', 'Async jobs'],
    districtIdentifierSupport: 'statewide-and-26-district',
    provenance: 'ILLUSTRATIVE',
    gisIntegrationPoints: ['GIS quality & provenance summary export', 'Spatial statistics CSV'],
    missingDataDependencies: ['Live DirectQuery warehouse / validated PBIX'],
  },
];

export class SpatialIntelligenceService {
  private readonly qualityEngine = new GisQualityEngine();
  private readonly bundleCache = new Map<
    string,
    {
      lisa: ReturnType<typeof computeLocalMoransI>;
      giStar: ReturnType<typeof computeGetisOrdGiStar>;
      accessibility: ReturnType<typeof computeDistrictAccessibilityReport>;
      qualityOverview: ReturnType<GisQualityEngine['assessAllLayers']>;
    }
  >();

  public clearCache(): void {
    this.bundleCache.clear();
  }

  public resolveDistrictId(
    candidateId: string | undefined | null,
    analytics: ComputedDistrictAnalytics[],
    fallbackId = 'visakhapatnam'
  ): string {
    if (candidateId && analytics.some((a) => a.district.id === candidateId)) {
      return candidateId;
    }
    if (analytics.some((a) => a.district.id === fallbackId)) {
      return fallbackId;
    }
    return analytics[0]?.district.id ?? fallbackId;
  }

  public filterDistricts(
    analytics: ComputedDistrictAnalytics[],
    filter: GeographicFilterCriteria
  ): ComputedDistrictAnalytics[] {
    return analytics.filter((a) => {
      if (filter.region && filter.region !== 'All' && a.district.region !== filter.region) {
        return false;
      }
      if (
        filter.corridorTag &&
        filter.corridorTag !== 'All' &&
        a.district.corridorTag !== filter.corridorTag
      ) {
        return false;
      }
      if (filter.searchQuery && filter.searchQuery.trim().length > 0) {
        const q = filter.searchQuery.trim().toLowerCase();
        const match =
          a.district.name.toLowerCase().includes(q) ||
          a.district.code.toLowerCase().includes(q) ||
          a.district.id.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }

  public computeSpatialBundle(
    analytics: ComputedDistrictAnalytics[],
    datasetVersion = '2024-25-baseline-v1'
  ) {
    const cacheKey = `${datasetVersion}:${analytics.length}:${analytics
      .slice(0, 3)
      .map((a) => `${a.district.id}=${a.deiScore}`)
      .join('|')}`;
    const cached = this.bundleCache.get(cacheKey);
    if (cached) {
      return cached;
    }

    const series = extractDistrictIndicatorSeries(analytics, 'dei');
    const weights = buildDistanceSpatialWeights(series.points, {
      method: 'knn',
      k: 4,
      rowStandardize: true,
    });
    const lisa = computeLocalMoransI(series.ids, series.values, weights, {
      permutations: 199,
      seed: 2026,
      alpha: 0.05,
    });
    const giStar = computeGetisOrdGiStar(series.ids, series.values, weights, {
      permutations: 199,
      seed: 2026,
      alpha: 0.05,
    });
    const facilities = extractBaselineInfrastructureFacilities();
    const accessibility = computeDistrictAccessibilityReport(
      analytics.map((a) => a.district),
      facilities,
      { maxThresholdKm: 250, weights: DEFAULT_ACCESSIBILITY_WEIGHTS }
    );
    const qualityOverview = this.qualityEngine.assessAllLayers({ recordHistory: false });
    const bundle = { lisa, giStar, accessibility, qualityOverview };
    if (this.bundleCache.size >= 8) {
      const oldest = this.bundleCache.keys().next().value;
      if (oldest) this.bundleCache.delete(oldest);
    }
    this.bundleCache.set(cacheKey, bundle);
    return bundle;
  }

  public getDistrictSpatialContext(
    districtId: string,
    analytics: ComputedDistrictAnalytics[] = computeAllDistrictAnalytics(
      AP_DISTRICTS,
      DEFAULT_DEI_WEIGHTS
    ),
    precomputed?: ReturnType<SpatialIntelligenceService['computeSpatialBundle']>
  ): DistrictSpatialContext {
    const resolvedId = this.resolveDistrictId(districtId, analytics);
    const row = analytics.find((a) => a.district.id === resolvedId) ?? analytics[0];
    const bundle = precomputed ?? this.computeSpatialBundle(analytics);

    const lisaUnit = bundle.lisa.units.find((u) => u.id === resolvedId);
    const giUnit = bundle.giStar.units.find((u) => u.id === resolvedId);
    const accUnit = bundle.accessibility.districts.find((d) => d.districtId === resolvedId);
    const nearest = accUnit?.categoryMetrics
      .filter((m) => m.available && m.distanceKm !== null)
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity))[0];

    const distLayer = bundle.qualityOverview.layers.find(
      (l) => l.layerId === 'layer-admin-districts-26'
    );
    const geo = AP_DISTRICT_GEO[resolvedId];

    return {
      districtId: row.district.id,
      districtName: row.district.name,
      code: row.district.code,
      region: row.district.region,
      corridorTag: row.district.corridorTag,
      coordinates: {
        lat: geo?.latLng[0] ?? 16.5,
        lng: geo?.latLng[1] ?? 80.6,
      },
      economicIndicators: {
        deiScore: row.deiScore,
        gddpCurrentCr: row.district.gddpCurrentCr,
        nddpCurrentCr: row.district.nddpCurrentCr,
        perCapitaIncomeRs: row.district.perCapitaIncomeRs,
        agricultureSharePct: row.district.agricultureSharePct,
        industrySharePct: row.district.industrySharePct,
        servicesSharePct: row.district.servicesSharePct,
        livestock26DistrictValue: null,
        livestockAvailabilityNote:
          'Official 2019 Livestock Census is published for 13 predecessor districts only; not disaggregated to 26 districts.',
      },
      spatialCluster: {
        lisaCluster: lisaUnit?.clusterType ?? 'UNAVAILABLE',
        lisaLocalI: lisaUnit?.localI ?? null,
        lisaBhPValue: lisaUnit?.bhAdjustedPValue ?? null,
        giStarHotspot: giUnit?.hotspotType ?? 'UNAVAILABLE',
        giStarZScore: giUnit?.giStarZScore ?? null,
        weightingMethod: 'knn (k=4, Haversine straight-line)',
        exploratoryNote:
          'Exploratory spatial autocorrelation over N=26 districts; statistical power is limited.',
      },
      accessibility: {
        accessibilityIndex: accUnit?.accessibilityIndex ?? null,
        scoreStatus: accUnit?.scoreStatus ?? 'unavailable',
        nearestHubName: nearest?.nearestFacilityName ?? null,
        nearestHubDistanceKm: nearest?.distanceKm ?? null,
        methodLabel: 'Straight-line Haversine proximity (road/rail network graph MISSING)',
      },
      riskContext: {
        compositeRiskScore: row.compositeRiskScore,
        rainfallVariabilityRisk: row.district.rainfallVariabilityRisk,
        isModelEstimate: true,
        distinctionNote:
          'Composite risk is a model-derived index combining calibrated structural & rainfall variability inputs.',
      },
      investmentContext: {
        industrySharePct: row.district.industrySharePct,
        portRailAccessScore: row.district.portRailAccessScore,
        causationDisclaimer:
          'Spatial proximity or cluster membership indicates correlation only, not causal investment return.',
      },
      digitalTwinContext: {
        isProjectionSimulation: true,
        baselineYear: '2024-25',
        horizonYears: [2034, 2047],
        simulationDisclaimer:
          '2034 and 2047 Digital Twin trajectories are scenario simulations, not official statistical forecasts.',
      },
      qualityAndProvenance: {
        dataSource: 'AP Economic Intelligence Baseline (DS-001) + Stage 3–9 GIS Engines',
        classification: 'ILLUSTRATIVE',
        layerQualityScore: distLayer?.overallScore ?? 0,
        certificationState: distLayer?.certificationState ?? 'QUALITY_PASSED_WITH_WARNINGS',
        mandalGeometryAvailable: false,
      },
      methodology:
        'Reuses Stage 5 k-NN spatial weights (k=4), Stage 6 straight-line Haversine accessibility, and Stage 9 GIS quality scoring.',
      limitations: [
        '26-district polygons are ILLUSTRATIVE 8-vertex rings; official Survey of India boundaries pending.',
        '679 statutory mandal polygons and road/rail network graphs are MISSING.',
        '25/26 district PCI vs 2011 population scale reconciliation remains disclosed.',
      ],
    };
  }

  public compareDistrictsSpatially(
    districtAId: string,
    districtBId: string,
    analytics: ComputedDistrictAnalytics[] = computeAllDistrictAnalytics(
      AP_DISTRICTS,
      DEFAULT_DEI_WEIGHTS
    )
  ): CrossWorkspaceDistrictComparison {
    const bundle = this.computeSpatialBundle(analytics);
    const districtA = this.getDistrictSpatialContext(districtAId, analytics, bundle);
    const districtB = this.getDistrictSpatialContext(districtBId, analytics, bundle);

    const accA = districtA.accessibility.accessibilityIndex;
    const accB = districtB.accessibility.accessibilityIndex;

    return {
      districtA,
      districtB,
      deltas: {
        deiDelta: Number((districtA.economicIndicators.deiScore - districtB.economicIndicators.deiScore).toFixed(2)),
        gddpDeltaCr: Number((districtA.economicIndicators.gddpCurrentCr - districtB.economicIndicators.gddpCurrentCr).toFixed(2)),
        nddpDeltaCr: Number((districtA.economicIndicators.nddpCurrentCr - districtB.economicIndicators.nddpCurrentCr).toFixed(2)),
        pciDeltaRs: Math.round(districtA.economicIndicators.perCapitaIncomeRs - districtB.economicIndicators.perCapitaIncomeRs),
        agricultureDeltaPct: Number((districtA.economicIndicators.agricultureSharePct - districtB.economicIndicators.agricultureSharePct).toFixed(2)),
        accessibilityDelta:
          accA !== null && accB !== null ? Number((accA - accB).toFixed(2)) : null,
        riskDelta: Number((districtA.riskContext.compositeRiskScore - districtB.riskContext.compositeRiskScore).toFixed(2)),
        livestockDelta: null,
      },
      missingDataNotes: [
        '26-district livestock counts are unavailable (published at 13-predecessor-district level only).',
        'Accessibility scores are provisional straight-line approximations pending road/rail network graphs.',
      ],
    };
  }

  public getExecutiveSpatialSummary(
    analytics: ComputedDistrictAnalytics[] = computeAllDistrictAnalytics(
      AP_DISTRICTS,
      DEFAULT_DEI_WEIGHTS
    )
  ): StatewideSpatialSummary {
    const bundle = this.computeSpatialBundle(analytics);
    const n = analytics.length || 1;
    const meanDeiScore = Number(
      (analytics.reduce((s, a) => s + a.deiScore, 0) / n).toFixed(2)
    );
    const meanCompositeRisk = Number(
      (analytics.reduce((s, a) => s + a.compositeRiskScore, 0) / n).toFixed(2)
    );
    const validAcc = bundle.accessibility.districts
      .map((d) => d.accessibilityIndex)
      .filter((v): v is number => v !== null);
    const meanAccessibilityIndex =
      validAcc.length > 0
        ? Number((validAcc.reduce((s, v) => s + v, 0) / validAcc.length).toFixed(2))
        : null;

    return {
      totalDistricts: analytics.length,
      meanDeiScore,
      meanAccessibilityIndex,
      meanCompositeRisk,
      lisaClusterCounts: bundle.lisa.clusterCounts,
      giStarHotspotCount: bundle.giStar.hotspotCount,
      giStarColdspotCount: bundle.giStar.coldspotCount,
      gisPortfolioQualityScore: bundle.qualityOverview.overallScore,
      officiallyVerifiedLayersCount: bundle.qualityOverview.stateCounts.OFFICIALLY_VERIFIED,
      provenanceDisclaimer:
        'All spatial statistics and quality scores are internal analytical summaries over illustrative 26-district baselines.',
    };
  }
}

export const defaultSpatialIntelligenceService = new SpatialIntelligenceService();
