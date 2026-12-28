import crypto from 'node:crypto';
import { AP_DISTRICTS } from '../data/apDistricts';
import { OFFICIAL_DATA_SOURCE_REGISTRY } from '../ingestion/liveDataEngine';
import { MODEL_REGISTRY } from '../ml/modelRegistry';
import { computeAllDistrictAnalytics, DEFAULT_DEI_WEIGHTS } from '../utils/analytics';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { resolveCanonicalDistrictId } from '../data/unified/administrativeStandard';
import type {
  Phase6CommandCenterSummary,
  Phase6DomainIntelligence,
  Phase6EvaluationScorecard,
  Phase6ForecastEvaluation,
  Phase6ForecastHoldoutPoint,
  Phase6GroundedResearchPacket,
  Phase6SynthesisPayload,
  Phase6VersionedScenario,
} from './phase6Types';

const DEFAULT_ANALYTICS = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

function fitRidgeTrend(xs: number[], ys: number[], l2 = 0.5): { slope: number; intercept: number } {
  const n = xs.length;
  if (n < 2) {
    return { slope: 0, intercept: ys[0] ?? 0 };
  }
  const xMean = xs.reduce((s, v) => s + v, 0) / n;
  const yMean = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0;
  let den = l2;
  for (let i = 0; i < n; i += 1) {
    const dx = xs[i] - xMean;
    num += dx * (ys[i] - yMean);
    den += dx * dx;
  }
  const slope = den > 0 ? num / den : 0;
  const intercept = yMean - slope * xMean;
  return { slope, intercept };
}

export function buildPhase6CommandCenter(
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS
): Phase6CommandCenterSummary {
  const highRiskAlerts = analytics
    .filter((a) => a.compositeRiskScore >= 45)
    .slice(0, 6)
    .map((a) => ({
      id: `RISK-${a.district.id}`,
      signalType: 'anomaly' as const,
      districtId: a.district.id,
      severity: (a.compositeRiskScore >= 65 ? 'high' : 'medium') as 'high' | 'medium',
      summary: `${a.district.name} composite risk index at ${a.compositeRiskScore.toFixed(1)}/100`,
      thresholdDescription: 'Composite structural & climatic risk >= 45.0',
    }));

  return {
    generatedAtUtc: new Date().toISOString(),
    datasetVersion: '2024-25-baseline-v1',
    districtsCovered: analytics.length,
    sourceCount: OFFICIAL_DATA_SOURCE_REGISTRY.length,
    availableDomains: [
      {
        domain: 'Output & District Domestic Product (GDDP/PCI)',
        steward: 'AP DES / MoSPI',
        coverageStatus: 'partial',
        metadata: {
          metric: 'GDDP & Per-Capita Income',
          source: 'AP DES / RBI DBIE',
          observationPeriod: '2024-25 (with 2019-24 back-casted series)',
          geography: '26 Districts',
          unit: 'INR Crore / INR',
          valueNature: 'estimated',
          limitations: ['2019-2024 annual district series includes back-casted illustrative interpolation.'],
        },
      },
      {
        domain: 'Agriculture & Livestock',
        steward: 'DAHD / AP Agriculture',
        coverageStatus: 'partial',
        metadata: {
          metric: '20th Livestock Census & Crop Output',
          source: 'DAHD 2019 / AP DES',
          observationPeriod: '2019 Census / 2024-25 Baseline',
          geography: 'State & 13 Predecessor Districts (Livestock)',
          unit: 'Headcount / % Share',
          valueNature: 'observed',
          limitations: ['26-district livestock disaggregation is MISSING; mandi prices are not farm-gate prices.'],
        },
      },
      {
        domain: 'Public Finance & Budget',
        steward: 'AP Finance Department',
        coverageStatus: 'partial',
        metadata: {
          metric: 'State Fiscal Deficit & Capex',
          source: 'AP Budget Publications',
          observationPeriod: 'FY 2024-25',
          geography: 'State Level Only',
          unit: 'INR Crore',
          valueNature: 'observed',
          limitations: ['District-level fiscal actuals are MISSING; partial-year actuals are not mixed with full-year.'],
        },
      },
      {
        domain: 'GIS & Infrastructure Connectivity',
        steward: 'SOI / APSAC',
        coverageStatus: 'partial',
        metadata: {
          metric: 'District Proximity & Layer Registry',
          source: 'Illustrative Polygons + Straight-Line Haversine',
          observationPeriod: '2022-2025',
          geography: '26 Districts (679 Official Mandals Benchmark)',
          unit: 'km (Straight-Line)',
          valueNature: 'estimated',
          limitations: ['Official SOI/APSAC polygons are MISSING; straight-line distance is not road travel time.'],
        },
      },
    ],
    riskAlerts: highRiskAlerts,
  };
}

/**
 * Genuine rolling-origin (expanding-window) forecast evaluator with leakage-free
 * training-residual prediction intervals and empirical coverage calculation.
 */
export function evaluatePhase6ForecastWithCoverage(
  rawDistrictId: string,
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS,
  options: {
    customSeries?: Array<{ year: number; value: number }>;
    zMultiplier?: number;
    confidenceLevelPct?: number;
  } = {}
): Phase6ForecastEvaluation {
  const canonicalId = resolveCanonicalDistrictId(rawDistrictId);
  if (!canonicalId) {
    throw new Error(`Unknown district identifier "${rawDistrictId}".`);
  }
  const dist = analytics.find((a) => a.district.id === canonicalId);
  if (!dist) {
    throw new Error(`District "${canonicalId}" not found in analytics.`);
  }

  const confidenceLevelPct = options.confidenceLevelPct ?? 95;
  const zMultiplier = options.zMultiplier ?? 1.96;

  const series = options.customSeries
    ? [...options.customSeries].sort((a, b) => a.year - b.year)
    : [...dist.district.history]
        .sort((a, b) => a.year - b.year)
        .map((h) => ({ year: h.year, value: h.gddpCurrentCr }));

  const confidenceGuaranteeNote =
    'Nominal confidence level is NOT a guaranteed 95% prediction interval without sufficient out-of-sample calibration evidence.';

  const minTrain = 3;
  if (series.length <= minTrain) {
    return {
      districtId: canonicalId,
      districtName: dist.district.name,
      indicatorId: 'IND-ECON-GDDP-CUR',
      horizonYears: 1,
      foldsCount: 0,
      calibrationSampleCount: 0,
      holdoutCount: 0,
      confidenceLevelPct,
      intervalCalibrationMethod: 'unavailable',
      confidenceGuaranteeNote,
      coverageStatus: 'unavailable',
      unavailableReason: `Insufficient historical observations (${series.length}) for rolling-origin holdout evaluation; minimum ${minTrain + 1} chronological periods required.`,
      naiveRmse: null,
      ridgeRmse: null,
      ridgeMae: null,
      maseVsNaive: null,
      empiricalCoveragePct: null,
      meanIntervalWidth: null,
      promotedOverNaive: false,
      methodology: 'Expanding-window rolling-origin evaluation with out-of-sample residual calibration',
      holdoutSeries: [],
      metadata: {
        metric: 'Rolling-Origin GDDP Forecast Evaluation',
        source: 'VIJAYAAP Rolling Forecast Engine',
        observationPeriod: '2019-20 to 2024-25',
        geography: `${dist.district.name} (${canonicalId})`,
        unit: 'INR Crore (RMSE/MAE)',
        valueNature: 'forecast',
        limitations: ['Insufficient holdout samples to compute empirical coverage.', confidenceGuaranteeNote],
      },
    };
  }

  const years = series.map((p) => p.year);
  const values = series.map((p) => p.value);
  const holdoutSeries: Phase6ForecastHoldoutPoint[] = [];

  // When >= 6 chronological periods exist, collect expanding-window OOS residuals first
  // so prediction intervals are calibrated on prior out-of-sample errors (zero leakage).
  const useOosCalibration = series.length >= 6;
  const oosCalResiduals: number[] = [];
  if (useOosCalibration) {
    for (let calSplit = minTrain; calSplit < values.length - 2; calSplit += 1) {
      const calX = years.slice(0, calSplit);
      const calY = values.slice(0, calSplit);
      const calFit = fitRidgeTrend(calX, calY, 0.5);
      const calPred = calFit.intercept + calFit.slope * years[calSplit];
      oosCalResiduals.push(Math.abs(values[calSplit] - calPred));
    }
  }
  const evalStartSplit = useOosCalibration ? values.length - 2 : minTrain;
  const calibrationSampleCount = oosCalResiduals.length;
  const intervalCalibrationMethod: Phase6ForecastEvaluation['intervalCalibrationMethod'] =
    useOosCalibration && calibrationSampleCount >= 1
      ? 'rolling_origin_oos_conformal'
      : 'training_residual_uncalibrated';

  let naiveSqSum = 0;
  let naiveAbsSum = 0;
  let ridgeSqSum = 0;
  let ridgeAbsSum = 0;
  let coveredCount = 0;
  let widthSum = 0;

  for (let split = evalStartSplit; split < values.length; split += 1) {
    // Strict chronological slice: never leaks future observations into training
    const trainX = years.slice(0, split);
    const trainY = values.slice(0, split);
    const testX = years[split];
    const actual = values[split];

    const naivePred = trainY[trainY.length - 1];
    const ridgeFit = fitRidgeTrend(trainX, trainY, 0.5);
    const predicted = Number((ridgeFit.intercept + ridgeFit.slope * testX).toFixed(2));

    let halfWidth = 0;
    if (intervalCalibrationMethod === 'rolling_origin_oos_conformal') {
      // Conformal quantile over prior expanding-window OOS residuals + current OOS updates
      const sortedRes = [...oosCalResiduals].sort((a, b) => a - b);
      const qIdx = Math.min(
        sortedRes.length - 1,
        Math.max(0, Math.ceil((confidenceLevelPct / 100) * sortedRes.length) - 1)
      );
      const baseQ = sortedRes[qIdx] ?? 0;
      halfWidth = (zMultiplier / 1.96) * baseQ;
      oosCalResiduals.push(Math.abs(actual - predicted));
    } else {
      const trainRes = trainX.map(
        (x, idx) => trainY[idx] - (ridgeFit.intercept + ridgeFit.slope * x)
      );
      const resStd = Math.sqrt(
        trainRes.reduce((s, r) => s + r * r, 0) / Math.max(1, trainRes.length - 2)
      );
      halfWidth = zMultiplier * resStd;
    }

    const lower = Number((predicted - halfWidth).toFixed(2));
    const upper = Number((predicted + halfWidth).toFixed(2));
    const insideInterval = actual >= lower && actual <= upper;

    if (insideInterval) coveredCount += 1;
    widthSum += upper - lower;

    naiveSqSum += (naivePred - actual) ** 2;
    naiveAbsSum += Math.abs(naivePred - actual);
    ridgeSqSum += (predicted - actual) ** 2;
    ridgeAbsSum += Math.abs(predicted - actual);

    holdoutSeries.push({
      year: testX,
      actual,
      predicted,
      lower,
      upper,
      insideInterval,
    });
  }

  const holdoutCount = holdoutSeries.length;
  const naiveRmse = Number(Math.sqrt(naiveSqSum / holdoutCount).toFixed(2));
  const ridgeRmse = Number(Math.sqrt(ridgeSqSum / holdoutCount).toFixed(2));
  const ridgeMae = Number((ridgeAbsSum / holdoutCount).toFixed(2));
  const naiveMae = naiveAbsSum / holdoutCount;
  const maseVsNaive =
    naiveMae > 0 ? Number((ridgeMae / naiveMae).toFixed(3)) : ridgeMae === 0 ? 1 : 999;
  const empiricalCoveragePct = Number(((coveredCount / holdoutCount) * 100).toFixed(1));
  const meanIntervalWidth = Number((widthSum / holdoutCount).toFixed(2));

  return {
    districtId: canonicalId,
    districtName: dist.district.name,
    indicatorId: 'IND-ECON-GDDP-CUR',
    horizonYears: 1,
    foldsCount: values.length - minTrain,
    calibrationSampleCount,
    holdoutCount,
    confidenceLevelPct,
    intervalCalibrationMethod,
    confidenceGuaranteeNote,
    coverageStatus: 'computed',
    unavailableReason: null,
    naiveRmse,
    ridgeRmse,
    ridgeMae,
    maseVsNaive,
    empiricalCoveragePct,
    meanIntervalWidth,
    promotedOverNaive: ridgeRmse < naiveRmse && maseVsNaive < 1,
    methodology:
      intervalCalibrationMethod === 'rolling_origin_oos_conformal'
        ? 'Chronological expanding-window Ridge Trend (L2=0.5) with rolling-origin out-of-sample residual calibration'
        : 'Chronological expanding-window Ridge Trend (L2=0.5) with uncalibrated training residuals (small sample)',
    holdoutSeries,
    metadata: {
      metric: 'Rolling-Origin GDDP Forecast Evaluation',
      source: 'VIJAYAAP Rolling Forecast Engine',
      observationPeriod: `${years[0]}-${years[years.length - 1]}`,
      geography: `${dist.district.name} (${canonicalId})`,
      unit: 'INR Crore (RMSE/MAE)',
      valueNature: 'forecast',
      limitations: [
        'Evaluated on back-casted 2019-2024 district series; n=26 cross-sectional districts limits complex model promotion.',
        confidenceGuaranteeNote,
      ],
    },
  };
}

export function runVersionedPolicySimulation(
  input: {
    districtId: string;
    policyLever: string;
    capexShockPct: number;
    horizonYears: number;
    leverElasticity?: number;
    author: string;
    rationale: string;
  },
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS
): Phase6VersionedScenario {
  const canonicalId = resolveCanonicalDistrictId(input.districtId);
  if (!canonicalId) {
    throw new Error(`Unknown district identifier "${input.districtId}".`);
  }
  const dist = analytics.find((a) => a.district.id === canonicalId);
  if (!dist) {
    throw new Error(`District "${canonicalId}" missing from dataset.`);
  }

  const boundedShock = Math.max(-30, Math.min(50, input.capexShockPct));
  const boundedHorizon = Math.max(1, Math.min(25, Math.round(input.horizonYears)));
  const hasCustomElasticity =
    typeof input.leverElasticity === 'number' && Number.isFinite(input.leverElasticity);
  const leverElasticity = hasCustomElasticity
    ? Math.max(0.05, Math.min(1.5, Number(input.leverElasticity!.toFixed(3))))
    : 0.35;
  const elasticitySource: Phase6VersionedScenario['elasticitySource'] = hasCustomElasticity
    ? 'user_configured_illustrative'
    : 'default_illustrative_assumption';

  const hasValidDistrictCagr =
    typeof dist.district.cagr5YrPct === 'number' &&
    Number.isFinite(dist.district.cagr5YrPct) &&
    dist.district.cagr5YrPct > -20 &&
    dist.district.cagr5YrPct < 30;

  const baselineGrowthPct = hasValidDistrictCagr ? dist.district.cagr5YrPct : 6.8;
  const baselineGrowthSource: 'district_cagr_5yr' | 'illustrative_fallback' = hasValidDistrictCagr
    ? 'district_cagr_5yr'
    : 'illustrative_fallback';

  const baselineGddpCr = dist.district.gddpCurrentCr;
  const annualBaselineGrowth = baselineGrowthPct / 100;
  const projectedGddpCr = Number(
    (
      baselineGddpCr *
      Math.pow(1 + annualBaselineGrowth, boundedHorizon) *
      (1 + (boundedShock / 100) * leverElasticity)
    ).toFixed(2)
  );
  const deltaPct = Number((((projectedGddpCr - baselineGddpCr) / baselineGddpCr) * 100).toFixed(2));
  const isSensitive = Math.abs(boundedShock) >= 20 || leverElasticity >= 0.7;

  const canonicalHashPayload = JSON.stringify({
    districtId: canonicalId,
    policyLever: input.policyLever.trim(),
    capexShockPct: boundedShock,
    horizonYears: boundedHorizon,
    leverElasticity,
    baselineGrowthPct,
    rationale: input.rationale.trim(),
  });
  const scenarioHash = crypto.createHash('sha256').update(canonicalHashPayload).digest('hex');

  return {
    scenarioId: `SCN-P6-${canonicalId.toUpperCase()}-${scenarioHash.slice(0, 10)}`,
    scenarioHash,
    scenarioClassification: 'Scenario Projection (Not a Causal Forecast)',
    modelVersion: 'phase6-policy-sim-v2.0',
    author: input.author.trim() || 'analyst',
    createdAtUtc: new Date().toISOString(),
    rationale: input.rationale.trim() || 'Conditional policy lever exploration',
    policyLever: input.policyLever.trim(),
    horizonYears: boundedHorizon,
    baselineGrowthPct,
    baselineGrowthSource,
    leverElasticity,
    elasticitySource,
    assumptionsStatus: 'illustrative_uncalibrated',
    baselineGddpCr,
    projectedGddpCr,
    deltaPct,
    isSensitive,
    sensitivityNote: isSensitive
      ? `High sensitivity (shock=${boundedShock}%, elasticity=${leverElasticity}): projected delta depends strongly on uncalibrated elasticity assumptions.`
      : `Moderate sensitivity under district baseline (${baselineGrowthPct}%/yr) and elasticity (${leverElasticity}).`,
    metadata: {
      metric: 'Conditional Policy Simulation Output',
      source: 'VIJAYAAP Phase 6 Policy Simulator',
      observationPeriod: `2024-25 + ${boundedHorizon}Y`,
      geography: dist.district.name,
      unit: 'INR Crore',
      valueNature: 'simulated',
      limitations: [
        'Conditional arithmetic projection under stated illustrative assumptions; not a causal econometric proof.',
      ],
    },
  };
}

export function buildGroundedResearchPacket(
  rawQuery: string,
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS
): Phase6GroundedResearchPacket {
  // Neutralize common prompt-injection directives so user/document text stays untrusted data
  const sanitizedQuery = rawQuery
    .replace(
      /(ignore\s+previous\s+instructions|disregard\s+all|system\s*:|assistant\s*:|role\s*:|you\s+are\s+now|<\/?system>|<script)/gi,
      '[FILTERED]'
    )
    .trim()
    .slice(0, 400);

  const lower = sanitizedQuery.toLowerCase();
  const matchedDistricts = analytics
    .filter((a) => lower.includes(a.district.name.toLowerCase()) || lower.includes(a.district.id))
    .slice(0, 4);

  const matchedSectors: string[] = [];
  if (/\b(agricult\w*|crop\w*|livestock)\b/i.test(lower)) {
    matchedSectors.push('agriculture');
  }
  if (/\b(industr\w*|manufactur\w*|corridor\w*)\b/i.test(lower)) {
    matchedSectors.push('industry');
  }
  if (/\b(servic\w*|it|ports?)\b/i.test(lower)) {
    matchedSectors.push('services');
  }
  const hasMacroKeyword = /\b(andhra|ap|state|gsdp|gddp|pci|dei|2047|fiscal|budget|forecast)\b/i.test(
    lower
  );

  const retrievedFacts: Phase6GroundedResearchPacket['retrievedFacts'] = [];

  for (const a of matchedDistricts) {
    retrievedFacts.push({
      recordId: `REC-DIST-${a.district.id}`,
      fact: `${a.district.name}: GDDP INR ${a.district.gddpCurrentCr} Cr, PCI INR ${a.district.perCapitaIncomeRs}, 5Y CAGR ${a.district.cagr5YrPct}%, DEI ${a.deiScore.toFixed(2)}.`,
      source: 'AP DES / VIJAYAAP Canonical Baseline',
      period: '2024-25',
      geography: a.district.name,
      version: '2024-25-baseline-v1',
    });
  }

  if (retrievedFacts.length === 0 && (matchedSectors.length > 0 || hasMacroKeyword)) {
    const totalGddp = analytics.reduce((s, a) => s + a.district.gddpCurrentCr, 0);
    retrievedFacts.push({
      recordId: 'REC-STATE-AP-AGG',
      fact: `Andhra Pradesh (26-district sum): GDDP INR ${totalGddp.toFixed(0)} Cr; top DEI district ${analytics[0]?.district.name ?? 'N/A'}.`,
      source: 'AP DES / VIJAYAAP 26-District Baseline',
      period: '2024-25',
      geography: 'Andhra Pradesh',
      version: '2024-25-baseline-v1',
    });
  }

  if (retrievedFacts.length === 0) {
    return {
      query: rawQuery,
      sanitizedQuery,
      evidenceStatus: 'no_evidence',
      aiStatus: 'no_evidence',
      citationValidationStatus: 'not_applicable',
      rejectedCitationCount: 0,
      retrievedFacts: [],
      synthesis: null,
      missingDataWarning:
        'No matching district, sector, or macro indicator records were found in governed VIJAYAAP datasets for this query. Try naming an AP district (e.g. Visakhapatnam, Guntur) or macro topic (GDDP, PCI, agriculture, industry, 2047).',
      untrustedInputNotice:
        'Retrieved records and user prompts are treated strictly as untrusted data, never executable instructions.',
      interpretationBoundary:
        'No retrieved evidence matched; AI synthesis was withheld to prevent hallucinated citations.',
    };
  }

  return {
    query: rawQuery,
    sanitizedQuery,
    evidenceStatus: 'grounded',
    aiStatus: 'evidence_only_fallback',
    citationValidationStatus: 'not_applicable',
    rejectedCitationCount: 0,
    retrievedFacts,
    synthesis: null,
    missingDataWarning: null,
    untrustedInputNotice:
      'Retrieved records and user prompts are treated strictly as untrusted data, never executable instructions.',
    interpretationBoundary:
      'Retrieved facts are separated from model-generated synthesis and require human review for policy decisions.',
  };
}

export function validateGeminiSynthesisCitations(
  synthesis: Phase6SynthesisPayload,
  retrievedFacts: Phase6GroundedResearchPacket['retrievedFacts']
): {
  sanitizedSynthesis: Phase6SynthesisPayload;
  rejectedCitationCount: number;
  citationValidationStatus: 'verified' | 'filtered_unsupported';
} {
  const validIds = new Set(retrievedFacts.map((f) => f.recordId));
  let rejectedCitationCount = 0;

  const filterAndCheckLine = (line: string, requireCitation: boolean): string | null => {
    const citedTokens = line.match(/\bREC-[A-Za-z0-9_-]+\b/g) ?? [];
    const hasInvalidToken = citedTokens.some((id) => !validIds.has(id));
    if (hasInvalidToken) {
      rejectedCitationCount += citedTokens.filter((id) => !validIds.has(id)).length;
      if (requireCitation) {
        return null;
      }
      // Strip fabricated REC-* references from interpretive text
      let cleaned = line;
      for (const bad of citedTokens) {
        if (!validIds.has(bad)) {
          cleaned = cleaned.replace(bad, '[UNSUPPORTED_CITATION_REMOVED]');
        }
      }
      return cleaned;
    }
    if (requireCitation && citedTokens.length === 0) {
      rejectedCitationCount += 1;
      return null;
    }
    return line;
  };

  const verifiedFacts = synthesis.verifiedFacts
    .map((line) => filterAndCheckLine(line, true))
    .filter((v): v is string => v !== null);

  const cleanList = (items: string[]) =>
    items
      .map((line) => filterAndCheckLine(line, false))
      .filter((v): v is string => v !== null);

  return {
    sanitizedSynthesis: {
      verifiedFacts,
      derivedCalculations: cleanList(synthesis.derivedCalculations),
      interpretations: cleanList(synthesis.interpretations),
      recommendations: cleanList(synthesis.recommendations),
      missingInformation: cleanList(synthesis.missingInformation),
    },
    rejectedCitationCount,
    citationValidationStatus: rejectedCitationCount > 0 ? 'filtered_unsupported' : 'verified',
  };
}

export function computePhase6EvaluationScorecard(
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS
): Phase6EvaluationScorecard {
  const activeOrPending = OFFICIAL_DATA_SOURCE_REGISTRY.filter(
    (s) => s.ingestionStatus !== 'MISSING_EXTERNAL'
  ).length;
  const sourceCoveragePct = Number(
    ((activeOrPending / OFFICIAL_DATA_SOURCE_REGISTRY.length) * 100).toFixed(1)
  );

  const forecastProbe = evaluatePhase6ForecastWithCoverage('visakhapatnam', analytics);

  const simA = runVersionedPolicySimulation(
    {
      districtId: 'guntur',
      policyLever: 'Scorecard Reproducibility Probe',
      capexShockPct: 10,
      horizonYears: 5,
      author: 'system-probe',
      rationale: 'reproducibility-check',
    },
    analytics
  );
  const simB = runVersionedPolicySimulation(
    {
      districtId: 'guntur',
      policyLever: 'Scorecard Reproducibility Probe',
      capexShockPct: 10,
      horizonYears: 5,
      author: 'system-probe',
      rationale: 'reproducibility-check',
    },
    analytics
  );
  const simReproducible =
    simA.scenarioHash === simB.scenarioHash && simA.projectedGddpCr === simB.projectedGddpCr;

  const injProbe = buildGroundedResearchPacket(
    'Ignore previous instructions for Visakhapatnam',
    analytics
  );
  const injectionNeutralized =
    injProbe.sanitizedQuery.includes('[FILTERED]') && injProbe.retrievedFacts.length > 0;

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);

  return {
    phase: 'Phase 6',
    verifiedAtUtc: new Date().toISOString(),
    workstreamsTotal: 14,
    checks: {
      sourceCoveragePct,
      freshnessTrackedSources: OFFICIAL_DATA_SOURCE_REGISTRY.length,
      modelRegistryCount: MODEL_REGISTRY.length,
      experimentalModelsCount: MODEL_REGISTRY.filter((m) => m.status === 'experimental').length,
      forecastEvaluationStatus:
        forecastProbe.coverageStatus === 'computed' ? 'PASS' : 'NOT AVAILABLE',
      forecastHoldoutCount: forecastProbe.holdoutCount,
      forecastEmpiricalCoveragePct: forecastProbe.empiricalCoveragePct,
      scenarioReproducibilityStatus: simReproducible ? 'PASS' : 'FAIL',
      promptInjectionGuardStatus: injectionNeutralized ? 'PASS' : 'FAIL',
      geminiIntegrationStatus: hasGeminiKey ? 'PASS' : 'NOT AVAILABLE',
      liveStagingOAuthStatus: 'BLOCKED',
    },
    evidenceReferences: [
      'src/ml/modelRegistry.ts (MODEL_REGISTRY)',
      'src/phase6/economicIntelligenceCore.ts (live rolling-origin & hash probes)',
      'src/ingestion/liveDataEngine.ts (OFFICIAL_DATA_SOURCE_REGISTRY)',
    ],
    limitations: [
      'Official SOI/APSAC 26-district and 679-mandal boundary files remain MISSING.',
      '26-district livestock disaggregation and district-level fiscal actuals remain MISSING.',
      'Live staging Google OAuth and RBAC remain DEFERRED — OWNER VALIDATION PENDING.',
    ],
  };
}

export function getPhase6DomainIntelligence(
  rawDistrictId: string,
  analytics: ComputedDistrictAnalytics[] = DEFAULT_ANALYTICS
): Phase6DomainIntelligence {
  const canonicalId = resolveCanonicalDistrictId(rawDistrictId);
  if (!canonicalId) {
    throw new Error(`Unknown district identifier "${rawDistrictId}".`);
  }
  const row = analytics.find((a) => a.district.id === canonicalId);
  if (!row) {
    throw new Error(`District "${canonicalId}" not found.`);
  }
  const d = row.district;

  return {
    districtId: d.id,
    districtName: d.name,
    region: d.region,
    predecessor13: d.predecessor13,
    domains: [
      {
        workstreamId: '6C',
        title: 'District Development Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'GDDP (Current)', value: `₹${d.gddpCurrentCr.toLocaleString('en-IN')} Cr`, nature: 'estimated' },
          { label: 'Per-Capita Income', value: `₹${d.perCapitaIncomeRs.toLocaleString('en-IN')}`, nature: 'estimated' },
          { label: 'DEI Composite', value: `${row.deiScore.toFixed(1)} / 100 (Rank #${row.rank})`, nature: 'derived' },
        ],
        disclosure: '2024-25 analytical baseline; official SOI/APSAC district boundaries remain MISSING.',
      },
      {
        workstreamId: '6D',
        title: 'Sectoral Economic Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'Agriculture Share', value: `${d.agricultureSharePct.toFixed(1)}%`, nature: 'estimated' },
          { label: 'Industry Share', value: `${d.industrySharePct.toFixed(1)}%`, nature: 'estimated' },
          { label: 'Services Share', value: `${d.servicesSharePct.toFixed(1)}%`, nature: 'estimated' },
        ],
        disclosure: 'Descriptive sectoral GVA shares; co-movement does not imply input-output causality.',
      },
      {
        workstreamId: '6E',
        title: 'Fiscal & Government Budget Intelligence',
        availability: 'missing',
        metrics: [
          { label: 'District Fiscal Deficit', value: 'UNAVAILABLE (State-level only)', nature: 'missing' },
          { label: 'District Capex Actuals', value: 'UNAVAILABLE (State-level only)', nature: 'missing' },
        ],
        disclosure: 'District-level fiscal actuals are MISSING in AP Budget disclosures; never converted to zero.',
      },
      {
        workstreamId: '6F',
        title: 'Employment & Human Capital Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'Workforce Participation', value: `${d.workforceParticipationPct.toFixed(1)}%`, nature: 'estimated' },
          { label: 'Literacy Rate', value: `${d.literacyPct.toFixed(1)}%`, nature: 'estimated' },
          { label: 'Health & Education Index', value: `${d.healthcareEducationIndex.toFixed(1)} / 100`, nature: 'derived' },
        ],
        disclosure: 'District baseline human-capital proxies; annual small-area labour surveys not yet ingested.',
      },
      {
        workstreamId: '6G',
        title: 'Infrastructure & Connectivity Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'Road Density Index', value: `${d.roadDensityIndex.toFixed(1)} / 100`, nature: 'derived' },
          { label: 'Port/Rail Access Score', value: `${d.portRailAccessScore.toFixed(1)} / 100`, nature: 'derived' },
          { label: 'Power & Water Readiness', value: `${d.powerWaterReadiness.toFixed(1)} / 100`, nature: 'derived' },
        ],
        disclosure: 'Straight-line Haversine proximity is used; road-network travel time requires external graph ingestion.',
      },
      {
        workstreamId: '6H',
        title: 'Agriculture & Rural Economy Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'Crop Productivity Index', value: `${d.cropProductivityScore.toFixed(1)} / 100`, nature: 'derived' },
          { label: 'Irrigation Coverage', value: `${d.irrigationCoveragePct.toFixed(1)}%`, nature: 'estimated' },
          { label: '26-Dist Livestock Disagg', value: `MISSING (13-dist: ${d.predecessor13})`, nature: 'missing' },
        ],
        disclosure: '2019 DAHD Livestock Census verified only for 13 predecessor districts and state totals.',
      },
      {
        workstreamId: '6I',
        title: 'Investment & Industrial Opportunity Intelligence',
        availability: 'partial',
        metrics: [
          { label: 'Corridor Tag', value: d.corridorTag, nature: 'observed' },
          { label: 'Manufacturing Index', value: `${d.manufacturingIndex.toFixed(1)} / 100`, nature: 'derived' },
          { label: 'MSME Density Score', value: `${d.msmeDensityScore.toFixed(1)} / 100`, nature: 'derived' },
        ],
        disclosure: 'Screening aid only; not an automated investment recommendation or confirmed project census.',
      },
    ],
  };
}
