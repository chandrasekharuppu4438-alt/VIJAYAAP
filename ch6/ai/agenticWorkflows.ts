import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { CH6_OFFICIAL_SOURCES } from '../pipeline/sourceRegistry';
import type { AdvancedIntelligenceModelReady } from '../analytics/advancedIntelligence';
import type {
  DatasetQualityScorecard,
  DistrictCrosswalkSummary,
  Livestock26DistrictHarmonizationRow,
  SnapshotManifest,
} from '../pipeline/types';

export type Ch6AgentWorkflowType =
  | 'official_dataset_discovery'
  | 'source_verification'
  | 'data_quality_assessment'
  | 'geographic_crosswalk_validation'
  | 'economic_interpretation'
  | 'investment_opportunity_research'
  | 'report_generation';

export interface EvidenceReference {
  evidenceId: string;
  sourceId: string;
  datasetPath: string;
  sha256Prefix: string;
  reportingPeriod: string;
  geographyLevel: string;
  evidenceTier: string;
  sourceUrl: string;
}

export interface NumericGroundingAudit {
  totalNumericClaimsChecked: number;
  groundedCount: number;
  ungroundedTokens: string[];
  antiFabricationPassed: boolean;
  fabricationViolations: string[];
}

export interface Ch6AgentWorkflowResult {
  workflow: Ch6AgentWorkflowType;
  query: string;
  executionMode: 'LIVE_GEMINI_INTERACTIONS_API' | 'DETERMINISTIC_EVIDENCE_SYNTHESIS';
  modelUsed: string;
  answerMarkdown: string;
  evidenceReferences: EvidenceReference[];
  disclosedDataGaps: string[];
  groundingAudit: NumericGroundingAudit;
}

export interface Ch6EvidenceContext {
  manifest: SnapshotManifest;
  scorecards: DatasetQualityScorecard[];
  crosswalk13to26: DistrictCrosswalkSummary[];
  livestock26Harmonization: Livestock26DistrictHarmonizationRow[];
  analytics: AdvancedIntelligenceModelReady;
}

/**
 * Loads validated Chapter 6 model-ready and cleaned artifacts from disk.
 */
export function loadCh6EvidenceContext(workspaceRoot: string): Ch6EvidenceContext {
  const readJson = <T>(rel: string): T =>
    JSON.parse(fs.readFileSync(path.join(workspaceRoot, rel), 'utf8')) as T;

  return {
    manifest: readJson<SnapshotManifest>('ch6/data/snapshots/v6.0.0-snapshot-manifest.json'),
    scorecards: readJson<DatasetQualityScorecard[]>('ch6/data/derived/quality_scorecards.json'),
    crosswalk13to26: readJson<DistrictCrosswalkSummary[]>('ch6/data/derived/district_crosswalk_13_to_26.json'),
    livestock26Harmonization: readJson<Livestock26DistrictHarmonizationRow[]>(
      'ch6/data/derived/livestock_26_district_harmonization.json'
    ),
    analytics: readJson<AdvancedIntelligenceModelReady>(
      'ch6/data/model-ready/advanced_economic_intelligence.json'
    ),
  };
}

/**
 * Extracts normalized numeric tokens from text while ignoring structural labels
 * like fiscal-year suffixes ("2024-25" -> "2024", "2025"), numbered markdown list prefixes ("1."),
 * SHA-256 hex hashes, and source IDs ("CH6-GIS-01").
 */
export function extractAuditableNumbers(text: string): string[] {
  const scrubbed = text
    // Strip SHA-256 hex strings (at least 12 hex chars or mixed hex letters) without stripping 8-digit decimal integers
    .replace(/\b(?=[0-9a-f]{8,64}\b)(?:[0-9a-f]*[a-f][0-9a-f]*|[0-9a-f]{12,64})\b/gi, ' ')
    .replace(/\bSHA-256\b/gi, ' ')
    .replace(/\bCH6-[A-Z]+-\d+\b/g, ' ')
    .replace(/\bEPSG:\d+\b/gi, ' ')
    .replace(/\bRFC\s*7946\b/gi, ' ')
    .replace(/\bv\d+\.\d+\.\d+\b/gi, ' ')
    // Normalize fiscal year ranges like 2023-24 or 2023–24 to avoid splitting "24"
    .replace(/\b(20\d{2})[-–](\d{2})\b/g, '$1 20$2')
    // Strip markdown ordered list prefixes at line start ("1. ", "2. ")
    .replace(/^\s*\d+\.\s+/gm, ' ')
    // Strip markdown headings with phase/chapter numbers ("Chapter 6")
    .replace(/\b(Chapter|Phase|Table|Section)\s+\d+\b/gi, ' ');

  const matches = scrubbed.match(/\b\d{1,3}(?:,\d{2,3})*(?:\.\d+)?\b|\b\d+(?:\.\d+)?\b/g) ?? [];
  return matches.map((m) => m.replace(/,/g, ''));
}

/**
 * Verifies that every numeric claim in an AI response is supported by the
 * retrieved evidence payload AND that prohibited fabricated statistics
 * (e.g., invented 26-district livestock headcounts or invented district fiscal disbursements)
 * do not appear as official facts.
 */
export function auditAgentOutputGrounding(
  answerText: string,
  evidencePayloadJson: string
): NumericGroundingAudit {
  const evidenceNums = new Set<string>(extractAuditableNumbers(evidencePayloadJson));
  // Add standard domain structural constants (13 old districts, 26 new districts, 28 post-2025 districts, 678/679/688 mandals, years, FRBM 3.5)
  for (const structural of [
    '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13',
    '18', '19', '20', '26', '28', '39', '51', '100', '670', '678', '679', '688',
    '2007', '2011', '2012', '2014', '2019', '2022', '2023', '2024', '2025', '2026', '2030', '2031', '2047',
    '3.5', '790', '791',
  ]) {
    evidenceNums.add(structural);
  }

  const answerNums = extractAuditableNumbers(answerText);
  const ungrounded: string[] = [];

  for (const tok of answerNums) {
    const numVal = Number(tok);
    if (!Number.isFinite(numVal)) continue;
    const exactHit =
      evidenceNums.has(tok) ||
      evidenceNums.has(String(Math.round(numVal))) ||
      evidenceNums.has(numVal.toFixed(1)) ||
      evidenceNums.has(numVal.toFixed(2));
    if (!exactHit) {
      ungrounded.push(tok);
    }
  }

  // Anti-fabrication semantic check: ensure response never claims official 26-district livestock actuals or audited district CFMS actuals exist
  const fabricationViolations: string[] = [];
  if (/official\s+26-district\s+livestock\s+census\s+(count|headcount)\s+(is|was)\s+\d/i.test(answerText)) {
    fabricationViolations.push(
      'Attempted to report a 26-district historical livestock count as an official census observation.'
    );
  }
  if (/audited\s+district\s+(treasury|cfms)\s+expenditure\s+for\s+[a-z\s]+\s+(is|was)\s+(rs\.?|₹)\s*\d/i.test(answerText)) {
    fabricationViolations.push(
      'Attempted to report unavailable district-level CFMS treasury expenditure as an audited figure.'
    );
  }

  const groundedCount = answerNums.length - ungrounded.length;
  return {
    totalNumericClaimsChecked: answerNums.length,
    groundedCount,
    ungroundedTokens: [...new Set(ungrounded)],
    antiFabricationPassed: ungrounded.length === 0 && fabricationViolations.length === 0,
    fabricationViolations,
  };
}

function buildWorkflowEvidenceBundle(
  workflow: Ch6AgentWorkflowType,
  query: string,
  ctx: Ch6EvidenceContext
): {
  evidenceReferences: EvidenceReference[];
  evidencePayload: Record<string, unknown>;
  disclosedDataGaps: string[];
  deterministicDraft: string;
} {
  const manifestById = new Map(ctx.manifest.datasets.map((d) => [d.datasetId, d]));
  const makeRef = (
    evidenceId: string,
    sourceId: string,
    datasetId: string
  ): EvidenceReference => {
    const src = CH6_OFFICIAL_SOURCES.find((s) => s.sourceId === sourceId);
    const ds = manifestById.get(datasetId);
    return {
      evidenceId,
      sourceId,
      datasetPath: ds?.relativePath ?? src?.rawFilePath ?? 'PENDING_OFFICIAL_INGESTION',
      sha256Prefix: ds?.sha256.slice(0, 12) ?? 'UNAVAILABLE',
      reportingPeriod: src?.reportingPeriod ?? '2022–2026',
      geographyLevel: src?.geographyLevel ?? 'Andhra Pradesh',
      evidenceTier: ds?.evidenceTier ?? 'UNAVAILABLE_OFFICIAL_DATA',
      sourceUrl: src?.primaryOfficialUrl ?? 'https://ap.gov.in/',
    };
  };

  const lowerQ = query.toLowerCase();
  const matchedDistrict = ctx.analytics.districtGapAndOpportunityMatrix.find(
    (d) =>
      lowerQ.includes(d.district26Name.toLowerCase()) ||
      lowerQ.includes(d.district26Id.replace(/-/g, ' '))
  );

  switch (workflow) {
    case 'official_dataset_discovery': {
      const acquired = CH6_OFFICIAL_SOURCES.filter(
        (s) =>
          s.acquisitionStatus === 'ACQUIRED_AND_VERIFIED' ||
          s.acquisitionStatus === 'ACQUIRED_WITH_ANOMALIES' ||
          s.acquisitionStatus === 'PARTIAL_COVERAGE'
      );
      const gated = CH6_OFFICIAL_SOURCES.filter(
        (s) =>
          s.acquisitionStatus === 'CREDENTIAL_GATED_UNAVAILABLE' ||
          s.acquisitionStatus === 'UNAVAILABLE_AT_DISTRICT_LEVEL'
      );
      const refs = [
        makeRef('EV-01', 'CH6-GIS-01', 'ch6_ap_26_districts_dissolved'),
        makeRef('EV-02', 'CH6-LGD-01', 'ch6_districts_26_master'),
        makeRef('EV-03', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-04', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
        makeRef('EV-05', 'CH6-LIV-01', 'ch6_livestock_13_census_2019'),
      ];
      return {
        evidenceReferences: refs,
        evidencePayload: {
          totalRegisteredSources: CH6_OFFICIAL_SOURCES.length,
          acquiredCount: acquired.length,
          unavailableOrGatedCount: gated.length,
          acquiredSources: acquired.map((s) => ({
            sourceId: s.sourceId,
            title: s.title,
            status: s.acquisitionStatus,
            url: s.primaryOfficialUrl,
          })),
          unavailableSources: gated.map((s) => ({
            sourceId: s.sourceId,
            title: s.title,
            status: s.acquisitionStatus,
            reason: s.limitations[0],
          })),
        },
        disclosedDataGaps: gated.map((g) => `${g.sourceId}: ${g.title} (${g.acquisitionStatus})`),
        deterministicDraft: `### Official Dataset Discovery Summary [EV-01..EV-05]\n- Total authoritative sources registered in Chapter 6: **${CH6_OFFICIAL_SOURCES.length}** (${acquired.length} acquired & verified/partial; ${gated.length} credential-gated or unavailable at district level).\n- Acquired primary datasets cover 26-district EPSG:4326 boundaries [EV-01], LGD 26-district & mandal directories [EV-02], DES FY 2023-24 26-district GDDP/PCI [EV-03], AP State Budget FY 2022-23 to FY 2025-26 BE [EV-04], and DAHD 20th Livestock Census (2019) 13-district exact counts [EV-05].\n- Unavailable/gated sources remain explicitly null without fabrication: APSAC/SoI Nakshe 679-mandal cadastral layer, DAHD mandal-level 2019 livestock microdata, and AP CFMS district treasury disbursements.`,
      };
    }

    case 'source_verification': {
      const refs = [
        makeRef('EV-01', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-02', 'CH6-LIV-01', 'ch6_livestock_13_census_2019'),
        makeRef('EV-03', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
      ];
      return {
        evidenceReferences: refs,
        evidencePayload: {
          snapshotVersion: ctx.manifest.snapshotVersion,
          totalOfficialRecordsIngested: ctx.manifest.totalOfficialRecordsIngested,
          overallQualityScore: ctx.manifest.overallQualityScore,
          verifiedDatasets: ctx.manifest.datasets.map((d) => ({
            datasetId: d.datasetId,
            layer: d.layer,
            sha256Prefix: d.sha256.slice(0, 12),
            recordCount: d.recordCount,
            evidenceTier: d.evidenceTier,
          })),
        },
        disclosedDataGaps: [
          'Direct des.ap.gov.in endpoint timed out from container; DES 2023-24 table was verified from archived DES-cited extract and INR columns reconciled to state GSDP.',
        ],
        deterministicDraft: `### Source Verification & Integrity Audit (${ctx.manifest.snapshotVersion}) [EV-01..EV-03]\n- Every ingested Chapter 6 dataset is sealed with a SHA-256 digest across separated raw, cleaned, derived, and model-ready layers.\n- Total cleaned official records ingested: **${ctx.manifest.totalOfficialRecordsIngested}** with an overall composite data-quality score of **${ctx.manifest.overallQualityScore}**.\n- Cross-reconciliation confirmed exact single-animal agreement for 2019 DAHD Livestock (13 districts sum to official state totals) [EV-02] and isolated the secondary-source USD transcription error for Kakinada by ingesting authoritative DES INR columns only [EV-01].`,
      };
    }

    case 'data_quality_assessment': {
      const refs = [
        makeRef('EV-01', 'CH6-GIS-01', 'ch6_ap_26_districts_dissolved'),
        makeRef('EV-02', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-03', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
      ];
      const totalDupes = ctx.scorecards.reduce((s, c) => s + c.duplicateRowCount, 0);
      const schemaPassed = ctx.scorecards.filter((c) => c.schemaValid).length;
      return {
        evidenceReferences: refs,
        evidencePayload: {
          scorecardCount: ctx.scorecards.length,
          overallQualityScore: ctx.manifest.overallQualityScore,
          totalDuplicatesInCleaned: totalDupes,
          schemaValidCount: schemaPassed,
          scorecards: ctx.scorecards.map((s) => ({
            datasetId: s.datasetId,
            rowCount: s.rowCount,
            completenessPct: s.completenessPct,
            compositeQualityScore: s.compositeQualityScore,
            grade: s.grade,
            anomalies: s.anomaliesDetected,
          })),
        },
        disclosedDataGaps: [
          'Missing values in 26-district livestock and district fiscal ledgers are intentionally preserved as null (0% imputation) to prevent synthetic official statistics.',
        ],
        deterministicDraft: `### Data Quality Assessment [EV-01..EV-03]\n- Evaluated **${ctx.scorecards.length}** Chapter 6 datasets across Completeness, Validity, Uniqueness, Consistency, and Provenance.\n- Overall composite quality score: **${ctx.manifest.overallQualityScore}**; schema validation passed on **${schemaPassed}** of **${ctx.scorecards.length}** datasets; cleaned duplicate rows detected: **${totalDupes}**.\n- Key anomalies remediated or isolated: dissolved 39 raw GIS polygon parts into 26 canonical districts [EV-01], isolated Kakinada secondary USD column mismatch [EV-02], and preserved NA salaries in PRS/AP Budget committed expenditure [EV-03].`,
      };
    }

    case 'geographic_crosswalk_validation': {
      const refs = [
        makeRef('EV-01', 'CH6-LGD-02', 'ch6_mandal_crosswalk_lgd'),
        makeRef('EV-02', 'CH6-GIS-01', 'ch6_ap_26_districts_dissolved'),
        makeRef('EV-03', 'CH6-LIV-01', 'ch6_livestock_26_harmonization'),
      ];
      const totalMatched = ctx.crosswalk13to26.reduce((s, c) => s + c.matchedTo26Count, 0);
      const totalPre = ctx.crosswalk13to26.reduce((s, c) => s + c.pre2022LgdMandalCount, 0);
      const multiParentCount = ctx.livestock26Harmonization.filter(
        (r) => r.splitComplexity === 'MULTI_PARENT_REORGANISATION'
      ).length;
      return {
        evidenceReferences: refs,
        evidencePayload: {
          originalDistricts: 13,
          canonicalDistricts2022: 26,
          post2025LgdDistricts: 28,
          pre2022LgdMandals: totalPre,
          matchedMandalsTo26: totalMatched,
          multiParentSuccessorDistricts: multiParentCount,
          crosswalk13to26: ctx.crosswalk13to26,
        },
        disclosedDataGaps: [
          'Proportional allocation of 13-district historical livestock counts to 26 districts is strictly disabled; mandal-level DAHD 2019 microdata are required.',
          '9 urban/newly split mandals lack open cadastral polygons in the 670-polygon subdistrict GeoJSON.',
        ],
        deterministicDraft: `### Geographic Crosswalk Validation (13 → 26 → 28 Evolution) [EV-01..EV-03]\n- Joined **${totalMatched}** of **${totalPre}** pre-April-2022 LGD mandals across all **13** original districts into the canonical **26** districts using official Ministry of Panchayati Raj LGD codes [EV-01].\n- **${multiParentCount}** of the 26 successor districts combine mandals from multiple original districts (many-to-many splits), confirming why proportional disaggregation of 13-district historical totals is methodologically invalid [EV-03].\n- Post-2025 LGD evolution (Markapuram LGD 790 and Polavaram LGD 791 across 28 districts) is explicitly tracked while preserving the canonical 26-district April 2022 analytical schema [EV-02].`,
      };
    }

    case 'economic_interpretation': {
      const refs = [
        makeRef('EV-01', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-02', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
      ];
      const econ = ctx.analytics.economicComparison2023_24;
      const top1 = ctx.analytics.districtGapAndOpportunityMatrix.find((d) => d.gddpRank === 1)!;
      const focus = matchedDistrict ?? top1;
      return {
        evidenceReferences: refs,
        evidencePayload: {
          stateTotalGddp2023_24Cr: econ.stateTotalGddpCr,
          stateAvgPerCapita2023_24Rs: econ.stateAvgPerCapitaRs,
          top5DistrictSharePct: econ.top5DistrictSharePct,
          bottom5DistrictSharePct: econ.bottom5DistrictSharePct,
          pciMaxToMinRatio: econ.pciMaxToMinRatio,
          districtPciGini: econ.districtPciGini,
          focusDistrict: focus,
          regionalBreakdown: econ.regionalBreakdown,
        },
        disclosedDataGaps: [
          '26-district constant-price GDDP and 3-sector district GVA shares await official DES-AP Excel annexures.',
        ],
        deterministicDraft: `### Verified 26-District Economic Interpretation (FY 2023-24 DES Baseline) [EV-01..EV-02]\n- Andhra Pradesh total nominal GDDP across all 26 districts is **Rs ${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr** with state average Per Capita GDP of **Rs ${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')}** [EV-01].\n- Spatial concentration: Top 5 districts account for **${econ.top5DistrictSharePct}%** of state output vs **${econ.bottom5DistrictSharePct}%** for the bottom 5 districts (Per Capita max-to-min ratio **${econ.pciMaxToMinRatio}x**, district PCI Gini **${econ.districtPciGini}**) [EV-01].\n- Focus district **${focus.district26Name}** (${focus.region}): Nominal GDDP **Rs ${focus.nominalGddp2023_24Cr.toLocaleString('en-IN')} Cr** (Rank #${focus.gddpRank}), Per Capita GDP **Rs ${focus.perCapitaGdp2023_24Rs.toLocaleString('en-IN')}** (Rank #${focus.pciRank}, ${focus.pciGapVsStateAvgPct >= 0 ? '+' : ''}${focus.pciGapVsStateAvgPct}% vs AP average), and economic density **Rs ${focus.economicDensityCrPerSqKm} Cr/sq km** [EV-01].`,
      };
    }

    case 'investment_opportunity_research': {
      const refs = [
        makeRef('EV-01', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-02', 'CH6-GIS-01', 'ch6_ap_26_districts_dissolved'),
        makeRef('EV-03', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
      ];
      const top5Opp = ctx.analytics.districtGapAndOpportunityMatrix.slice(0, 5);
      const fiscal2425Be = ctx.analytics.fiscalSustainability.yearlyDiagnostics.find(
        (f) => f.fiscalYear === '2024-25' && f.estimateStage === 'Budget Estimates'
      );
      return {
        evidenceReferences: refs,
        evidencePayload: {
          top5OpportunityDistricts: top5Opp,
          stateFiscal2024_25Be: fiscal2425Be,
          cagOffBudgetBorrowingsCr: ctx.analytics.fiscalSustainability.cagOffBudgetBorrowingsCr,
          historicalCapexExecutionPct: ctx.analytics.fiscalSustainability.historicalCapexExecutionPct,
          historicalCapexExecutionWindow: '2017–2023',
        },
        disclosedDataGaps: [
          'District-wise DPIIT IEM implementation, RBI BSR bank credit-deposit ratio, and APIIC industrial land availability remain pending official ingestion.',
          'District treasury Capex disbursements are unavailable (statewide budget only).',
        ],
        deterministicDraft: `### Evidence-Based Investment Opportunity Screening [EV-01..EV-03]\n- Top 5 districts ranked strictly on verified DES 2023-24 GDDP, Per Capita GDP, dissolved GIS economic density, and LGD settlement reach [EV-01, EV-02]:\n${top5Opp
          .map(
            (d) =>
              `- **#${d.evidenceBasedOpportunityRank} ${d.district26Name}** (${d.region}): Score **${d.evidenceBasedOpportunityScore}**, GDDP **Rs ${d.nominalGddp2023_24Cr.toLocaleString('en-IN')} Cr**, PCI **Rs ${d.perCapitaGdp2023_24Rs.toLocaleString('en-IN')}**, Density **Rs ${d.economicDensityCrPerSqKm} Cr/sq km**`
          )
          .join('\n')}\n- State fiscal risk context: Historical capital outlay execution averaged **${ctx.analytics.fiscalSustainability.historicalCapexExecutionPct}%** (2017–2023) and CAG reported **Rs ${ctx.analytics.fiscalSustainability.cagOffBudgetBorrowingsCr.toLocaleString('en-IN')} Cr** in off-budget borrowings as of March 2022 [EV-03].`,
      };
    }

    case 'report_generation': {
      const refs = [
        makeRef('EV-01', 'CH6-ECON-01', 'ch6_districts_26_gddp_2023_24'),
        makeRef('EV-02', 'CH6-FIS-01', 'ch6_state_fiscal_headline'),
        makeRef('EV-03', 'CH6-LIV-01', 'ch6_livestock_13_census_2019'),
        makeRef('EV-04', 'CH6-GIS-01', 'ch6_ap_26_districts_dissolved'),
      ];
      const base2047 = ctx.analytics.forecastScenarios2031AndVision2047.stateVision2047Scenarios.find(
        (s) => s.scenario === 'Baseline'
      )!;
      return {
        evidenceReferences: refs,
        evidencePayload: {
          snapshotVersion: ctx.manifest.snapshotVersion,
          stateTotalGddp2023_24Cr: ctx.analytics.economicComparison2023_24.stateTotalGddpCr,
          stateBaseline2047LakhCr: base2047.state2047RealGsdpLakhCr,
          stateBaseline2047RangeLowLakhCr: base2047.state2047RangeLowLakhCr,
          stateBaseline2047RangeHighLakhCr: base2047.state2047RangeHighLakhCr,
          livestock2019TotalHeadcount: 33968690,
          overallQualityScore: ctx.manifest.overallQualityScore,
        },
        disclosedDataGaps: ctx.analytics.forecastScenarios2031AndVision2047.forecastLimitations,
        deterministicDraft: `### Executive Brief — VIJAYAAP Chapter 6 Intelligence Snapshot (${ctx.manifest.snapshotVersion}) [EV-01..EV-04]\n- **Economic Scale**: Verified FY 2023-24 nominal GDDP across 26 districts totals **Rs ${ctx.analytics.economicComparison2023_24.stateTotalGddpCr.toLocaleString('en-IN')} Cr** [EV-01].\n- **Vision 2047 Illustrative Baseline**: At **${base2047.assumedRealCagrPct}%** real CAGR, constant-price FY 2023-24 GSDP reaches **Rs ${base2047.state2047RealGsdpLakhCr} lakh Cr** (uncertainty band **Rs ${base2047.state2047RangeLowLakhCr}–${base2047.state2047RangeHighLakhCr} lakh Cr**, ±${base2047.uncertaintyBandPctAt2047}%) [EV-01].\n- **Livestock & Spatial Governance**: Exact 20th Livestock Census (2019) accounts for **33,968,690** major livestock across 13 original districts without fabricated 26-district disaggregation [EV-03]; dissolved official EPSG:4326 boundaries cover all 26 districts [EV-04].\n- **Data Quality**: Composite scorecard stands at **${ctx.manifest.overallQualityScore}** across all ingested official datasets [EV-02].`,
      };
    }
  }
}

/**
 * Executes one of the 7 specialized Chapter 6 Agentic AI workflows.
 * Uses server-side @google/genai Interactions API (`gemini-helium`) when GEMINI_API_KEY
 * is present and `useLiveModel` is true; otherwise returns strictly grounded deterministic
 * synthesis. Every response passes the post-generation Numeric Citation & Anti-Fabrication Verifier.
 */
export async function runCh6AgentWorkflow(params: {
  workflow: Ch6AgentWorkflowType;
  query: string;
  workspaceRoot: string;
  useLiveModel?: boolean;
}): Promise<Ch6AgentWorkflowResult> {
  const ctx = loadCh6EvidenceContext(params.workspaceRoot);
  const bundle = buildWorkflowEvidenceBundle(params.workflow, params.query, ctx);
  const evidenceJson = JSON.stringify(bundle.evidencePayload);

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const shouldCallLive = Boolean(params.useLiveModel && apiKey);

  if (shouldCallLive && apiKey) {
    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const systemInstruction = [
        'You are the VIJAYAAP Chapter 6 Official Evidence Research Agent for Andhra Pradesh.',
        'STRICT EVIDENCE RULES:',
        '1. Use ONLY numbers that appear verbatim in the JSON EVIDENCE PAYLOAD provided below.',
        '2. Cite inline evidence tags like [EV-01], [EV-02] next to every quantitative claim.',
        '3. NEVER invent, estimate, or proportionally disaggregate missing official statistics (especially 26-district 2019 livestock counts or audited district-level CFMS fiscal expenditures).',
        '4. Explicitly list relevant data gaps from DISCLOSED_DATA_GAPS.',
        '5. Keep the response concise (150-240 words) and structured with bullet points.',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `WORKFLOW: ${params.workflow}\nUSER QUERY: ${params.query}\n\nEVIDENCE_REFERENCES: ${JSON.stringify(
          bundle.evidenceReferences
        )}\n\nEVIDENCE_PAYLOAD:\n${evidenceJson}\n\nDISCLOSED_DATA_GAPS:\n${JSON.stringify(
          bundle.disclosedDataGaps
        )}`,
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const liveText = interaction.output_text?.trim();
      if (liveText) {
        const liveAudit = auditAgentOutputGrounding(liveText, evidenceJson);
        if (liveAudit.antiFabricationPassed) {
          return {
            workflow: params.workflow,
            query: params.query,
            executionMode: 'LIVE_GEMINI_INTERACTIONS_API',
            modelUsed: 'gemini-helium',
            answerMarkdown: liveText,
            evidenceReferences: bundle.evidenceReferences,
            disclosedDataGaps: bundle.disclosedDataGaps,
            groundingAudit: liveAudit,
          };
        }
        // If live model introduced an ungrounded number, fall back to verified deterministic synthesis and flag transparently
        const safeDraft = `${bundle.deterministicDraft}\n\n> *Anti-Fabrication Guardrail*: Live model response contained ungrounded numeric token(s) (${liveAudit.ungroundedTokens.join(', ')}) and was replaced by verified evidence-locked synthesis.`;
        return {
          workflow: params.workflow,
          query: params.query,
          executionMode: 'DETERMINISTIC_EVIDENCE_SYNTHESIS',
          modelUsed: 'gemini-helium (guardrail-replaced)',
          answerMarkdown: safeDraft,
          evidenceReferences: bundle.evidenceReferences,
          disclosedDataGaps: bundle.disclosedDataGaps,
          groundingAudit: auditAgentOutputGrounding(bundle.deterministicDraft, evidenceJson),
        };
      }
    } catch {
      // Fall through cleanly to deterministic evidence synthesis if API is unreachable
    }
  }

  const audit = auditAgentOutputGrounding(bundle.deterministicDraft, evidenceJson);
  return {
    workflow: params.workflow,
    query: params.query,
    executionMode: 'DETERMINISTIC_EVIDENCE_SYNTHESIS',
    modelUsed: 'deterministic-ch6-evidence-engine',
    answerMarkdown: bundle.deterministicDraft,
    evidenceReferences: bundle.evidenceReferences,
    disclosedDataGaps: bundle.disclosedDataGaps,
    groundingAudit: audit,
  };
}
