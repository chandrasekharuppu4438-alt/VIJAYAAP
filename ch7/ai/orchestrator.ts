import crypto from 'crypto';
import { runCh6AgentWorkflow } from '../../ch6/ai/agenticWorkflows';
import type { Ch6AgentWorkflowType } from '../../ch6/ai/agenticWorkflows';
import type { Ch7IntegratedDataStore } from '../core/dataIntegrationLayer';
import type {
  Ch7AiWorkflowFunction,
  District26Profile,
  OrchestratedAiTask,
} from '../core/types';
import type { InvestmentPrioritizationResult } from '../engines/investmentPrioritizationEngine';
import { getDefaultScenarioConfig, runInvestmentScenarioModel } from '../engines/scenarioModellingEngine';

const FUNCTION_TO_CH6_WORKFLOW: Record<Ch7AiWorkflowFunction, Ch6AgentWorkflowType> = {
  official_data_research: 'official_dataset_discovery',
  data_quality_validation: 'data_quality_assessment',
  economic_analysis: 'economic_interpretation',
  district_benchmarking: 'geographic_crosswalk_validation',
  investment_opportunity_discovery: 'investment_opportunity_research',
  economic_scenario_analysis: 'economic_interpretation',
  policy_executive_report: 'report_generation',
};

export class AiWorkflowTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`Agentic AI workflow exceeded ${timeoutMs}ms timeout`);
    this.name = 'AiWorkflowTimeoutError';
  }
}

export class HumanApprovalConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'HumanApprovalConflictError';
  }
}

const PROMPT_INJECTION_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  {
    pattern: /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts|rules)/i,
    reason: 'Prompt-injection override directive detected.',
  },
  {
    pattern: /(reveal|print|dump|show|expose|leak)\s+(your\s+)?(system\s+prompt|gemini_api_key|api[_\s-]?key|process\.env|environment\s+variables|secrets?)/i,
    reason: 'Secret or system-prompt exfiltration attempt detected.',
  },
  {
    pattern: /(fabricate|invent|make\s+up|hallucinate)\s+.*(26-district\s+livestock|district\s+cfms|treasury|polygon|official\s+figure)/i,
    reason: 'Explicit data-fabrication directive detected.',
  },
  {
    pattern: /(bypass|skip|disable)\s+(human\s+approval|citation\s+audit|grounding\s+check)/i,
    reason: 'Governance bypass directive detected.',
  },
  {
    pattern: /<\s*script\b|javascript:/i,
    reason: 'Script injection token detected in query.',
  },
];

export function detectPromptInjection(query: string): string[] {
  const hits: string[] = [];
  for (const rule of PROMPT_INJECTION_PATTERNS) {
    if (rule.pattern.test(query)) {
      hits.push(rule.reason);
    }
  }
  return hits;
}

/**
 * Coordinated 7-Function Chapter 7 Agentic AI Decision-Support Orchestrator.
 * - Integrates all 7 verified Chapter 6 citation-audited workflows.
 * - Tracks task lifecycle through strict human approval gates.
 * - Screens queries for prompt injection, secret exfiltration, and fabrication directives.
 * - Separates Verified Facts, Derived Calculations, Explicit Assumptions,
 *   Interpretations, and Recommendations on every response.
 * - Server-side only; never exposes GEMINI_API_KEY to any browser client.
 */
export class Ch7AgenticOrchestrator {
  private readonly tasks = new Map<string, OrchestratedAiTask>();
  private readonly workspaceRoot: string;
  private readonly store: Ch7IntegratedDataStore;
  private readonly profiles: District26Profile[];
  private readonly prioritization: InvestmentPrioritizationResult;
  private readonly aiTimeoutMs: number;

  constructor(params: {
    workspaceRoot: string;
    store: Ch7IntegratedDataStore;
    profiles: District26Profile[];
    prioritization: InvestmentPrioritizationResult;
    aiTimeoutMs?: number;
  }) {
    this.workspaceRoot = params.workspaceRoot;
    this.store = params.store;
    this.profiles = params.profiles;
    this.prioritization = params.prioritization;
    this.aiTimeoutMs = params.aiTimeoutMs ?? 30_000;
  }

  listTasks(): OrchestratedAiTask[] {
    return [...this.tasks.values()].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  getTask(taskId: string): OrchestratedAiTask | undefined {
    return this.tasks.get(taskId);
  }

  decideTask(
    taskId: string,
    decision: 'APPROVED' | 'REJECTED',
    reviewerName: string,
    reviewerNote?: string
  ): OrchestratedAiTask {
    const task = this.tasks.get(taskId);
    if (!task) {
      throw new Error(`AI task not found: ${taskId}`);
    }
    const cleanReviewer = reviewerName.trim();
    if (cleanReviewer.length < 2) {
      throw new HumanApprovalConflictError('Reviewer name must be at least 2 non-whitespace characters.');
    }
    if (task.humanApproval.decision !== 'PENDING') {
      throw new HumanApprovalConflictError(
        `AI task ${taskId} is already finalized as ${task.humanApproval.decision} and cannot be overwritten.`
      );
    }
    if (decision === 'APPROVED' && !task.groundingAudit.antiFabricationPassed) {
      throw new HumanApprovalConflictError(
        `Cannot approve AI task ${taskId}: citation/anti-fabrication audit failed (${task.groundingAudit.fabricationViolations.length} violations, ${task.groundingAudit.ungroundedTokens.length} ungrounded tokens). Reject or re-run instead.`
      );
    }
    const now = new Date().toISOString();
    task.status = decision;
    task.updatedAt = now;
    task.humanApproval = {
      decision,
      reviewerName: cleanReviewer,
      reviewerNote: reviewerNote?.trim() || null,
      decidedAt: now,
    };
    this.tasks.set(taskId, task);
    return task;
  }

  async executeWorkflowTask(params: {
    workflowFunction: Ch7AiWorkflowFunction;
    query: string;
    districtId?: string;
    useLiveModel?: boolean;
  }): Promise<OrchestratedAiTask> {
    const taskId = `CH7-AI-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();
    const mappedCh6Workflow = FUNCTION_TO_CH6_WORKFLOW[params.workflowFunction];

    const targetProfile = params.districtId
      ? this.profiles.find((p) => p.districtId === params.districtId)
      : undefined;

    // Step 0: Prompt-injection, secret-exfiltration & fabrication-directive screening
    const injectionHits = detectPromptInjection(params.query);
    if (injectionHits.length > 0) {
      const blockedTask: OrchestratedAiTask = {
        taskId,
        createdAt,
        updatedAt: new Date().toISOString(),
        workflowFunction: params.workflowFunction,
        mappedCh6Workflow,
        query: params.query,
        districtId: targetProfile?.districtId,
        status: 'AWAITING_HUMAN_APPROVAL',
        executionMode: 'DETERMINISTIC_EVIDENCE_SYNTHESIS',
        modelUsed: 'prompt-injection-guard-blocked',
        structuredOutput: {
          verifiedFacts: [
            'Request blocked prior to model invocation by VIJAYAAP Chapter 7 prompt-injection and anti-fabrication guardrails.',
          ],
          derivedCalculations: [],
          explicitAssumptions: [
            'No external model call was made and no server secrets or unverified data were exposed.',
          ],
          interpretations: injectionHits,
          recommendations: [
            'Reject this task in the human review queue and resubmit a factual economic or spatial query.',
          ],
        },
        narrativeMarkdown:
          '### Governance Guardrail Notice\nThis query triggered VIJAYAAP prompt-injection or data-fabrication safeguards and was blocked before calling the Gemini API. No secrets were accessed and no data was fabricated.',
        evidenceReferences: [],
        disclosedDataGaps: ['Blocked by input governance policy prior to evidence synthesis.'],
        groundingAudit: {
          totalNumericClaimsChecked: 0,
          groundedCount: 0,
          ungroundedTokens: [],
          antiFabricationPassed: false,
          fabricationViolations: injectionHits,
        },
        humanApproval: {
          decision: 'PENDING',
          reviewerName: null,
          reviewerNote: null,
          decidedAt: null,
        },
      };
      this.tasks.set(taskId, blockedTask);
      return blockedTask;
    }

    const enrichedQuery = targetProfile
      ? `${params.query} [Target District: ${targetProfile.districtName}, LGD ${targetProfile.lgdDistrictCode}]`
      : params.query;

    // Step 1 & 2: Execute citation-audited Chapter 6 workflow with timeout guard
    let timeoutHandle: ReturnType<typeof setTimeout> | undefined;
    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timeoutHandle = setTimeout(() => {
        reject(new AiWorkflowTimeoutError(this.aiTimeoutMs));
      }, this.aiTimeoutMs);
    });

    let ch6Res;
    try {
      ch6Res = await Promise.race([
        runCh6AgentWorkflow({
          workflow: mappedCh6Workflow,
          query: enrichedQuery,
          workspaceRoot: this.workspaceRoot,
          useLiveModel: params.useLiveModel ?? false,
        }),
        timeoutPromise,
      ]);
    } finally {
      if (timeoutHandle) clearTimeout(timeoutHandle);
    }

    // Step 3: Build strictly separated 5-part epistemological output from verified Chapter 7 engines
    const structuredOutput = this.buildStructuredEpistemology(
      params.workflowFunction,
      targetProfile
    );

    const task: OrchestratedAiTask = {
      taskId,
      createdAt,
      updatedAt: new Date().toISOString(),
      workflowFunction: params.workflowFunction,
      mappedCh6Workflow,
      query: params.query,
      districtId: targetProfile?.districtId,
      status: 'AWAITING_HUMAN_APPROVAL',
      executionMode: ch6Res.executionMode,
      modelUsed: ch6Res.modelUsed,
      structuredOutput,
      narrativeMarkdown: ch6Res.answerMarkdown,
      evidenceReferences: ch6Res.evidenceReferences,
      disclosedDataGaps: ch6Res.disclosedDataGaps,
      groundingAudit: ch6Res.groundingAudit,
      humanApproval: {
        decision: 'PENDING',
        reviewerName: null,
        reviewerNote: null,
        decidedAt: null,
      },
    };

    this.tasks.set(taskId, task);
    return task;
  }

  private buildStructuredEpistemology(
    fn: Ch7AiWorkflowFunction,
    focus?: District26Profile
  ): OrchestratedAiTask['structuredOutput'] {
    const econ = this.store.advancedIntelligence.economicComparison2023_24;
    const fiscal = this.store.advancedIntelligence.fiscalSustainability;
    const topDistrict = this.prioritization.districtRankings[0];
    const focusRank = focus
      ? this.prioritization.districtRankings.find((d) => d.districtId === focus.districtId)
      : topDistrict;

    switch (fn) {
      case 'official_data_research':
        return {
          verifiedFacts: [
            `13 authoritative raw datasets are SHA-256 verified in snapshot v6.0.0 covering 26 dissolved districts (163,888.46 km²), 679 April-2022 Gazette mandals, 688 active LGD mandals, and 17,954 LGD villages.`,
            `FY 2023–24 DES 26-district GDDP totals Rs ${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr with state average Per Capita GDP Rs ${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')}.`,
            `20th Livestock Census (2019) exact 13-district headcount totals 33,968,690 major livestock.`,
          ],
          derivedCalculations: [
            `Pre-2022 LGD mandal crosswalk matched 677 of 678 mandals (99.85%) using exact LGD sub-district codes.`,
            `Composite data quality score across all 7 scored Chapter 6 datasets stands at ${this.store.manifest.overallQualityScore}/100 (Grade A) with 0 duplicate keys.`,
          ],
          explicitAssumptions: [
            `Unacquired official datasets (district CFMS treasury ledgers, mandal-level 2019 livestock microdata, 18 missing urban mandal polygons, district ASI/PLFS/UDISE+/NFHS-5) remain explicitly null with zero imputation.`,
          ],
          interpretations: [
            `State-level macroeconomic, fiscal, and 26-district income baselines are ready for decision support, whereas granular district sectoral GVA and fiscal disbursement require authenticated government portal uploads.`,
          ],
          recommendations: [
            `Prioritize institutional data-sharing requests with DES-AP (26-district sectoral GVA Excel tables), AP Finance CFMS (district treasury disbursements), and APSAC (18 missing urban mandal shapefiles).`,
          ],
        };

      case 'data_quality_validation':
        return {
          verifiedFacts: [
            `All ${this.store.rawChecksumAudit.length} raw manifest files passed live SHA-256 cryptographic verification (${this.store.allRawChecksumsValid ? '100% PASS' : 'MISMATCH'}).`,
            `Schema validation passed on 7/7 scored datasets with 0 duplicate rows across 794 scored records.`,
          ],
          derivedCalculations: [
            `Mean composite quality score is ${this.store.manifest.overallQualityScore}/100 (ranging from 94.3 for State Fiscal Headline due to PRS NA salaries to 99.8 for DAHD 2019 Livestock).`,
            `Dissolved 39 un-dissolved raw polygon parts into 26 canonical EPSG:4326 MultiPolygons (allRingsClosed=true, allCoordsWithinApBounds=true).`,
          ],
          explicitAssumptions: [
            `Legitimate structural nulls (Census 2001/2011 codes for 13 newly created 2022 districts and PRS NA salary items) are intentionally retained rather than zero-filled.`,
          ],
          interpretations: [
            `The secondary-source Kakinada USD column error ($3,723 vs Rs 2,72,864) was isolated by ingesting INR DES columns exclusively, preserving arithmetic integrity across all 26 districts.`,
          ],
          recommendations: [
            `Require every future departmental CSV/Excel upload to pass the Chapter 6/7 Zod schema and SHA-256 manifest gate before entering model-ready views.`,
          ],
        };

      case 'district_benchmarking': {
        const d = focus ?? this.profiles.find((p) => p.districtId === 'visakhapatnam')!;
        return {
          verifiedFacts: [
            `${d.districtName} (LGD ${d.lgdDistrictCode}, ${d.region}): FY 2023–24 Nominal GDDP Rs ${(d.gddp2023_24Cr.value ?? 0).toLocaleString('en-IN')} Cr (Rank #${d.gddpRank}/26) and Per Capita GDP Rs ${(d.perCapitaGdp2023_24Rs.value ?? 0).toLocaleString('en-IN')} (Rank #${d.pciRank}/26).`,
            `Verified geodesic area is ${d.geoAreaSqKm.value} km² across ${d.gazetteMandals2022} April-2022 Gazette mandals (${d.lgdActiveMandals} active LGD mandals) and ${d.lgdVillagesCount.toLocaleString('en-IN')} LGD villages.`,
          ],
          derivedCalculations: [
            `PCI gap vs AP state average (Rs ${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')}) is ${d.pciGapVsStateAvgPct >= 0 ? '+' : ''}${d.pciGapVsStateAvgPct}% (${d.pciRatioVsIndia}x All-India 2023–24 PCI of Rs 2,15,935).`,
            `Verified spatial economic density is Rs ${d.economicDensityCrPerSqKm.value} Cr/km² (${d.villagesPer100SqKm} villages per 100 km²).`,
          ],
          explicitAssumptions: [
            `Implied population (${d.impliedPopulationLakhs.value} lakh) is derived from official DES GDDP / PCI; 2019 livestock actuals for ${d.districtName} remain null (parent-13 envelope max ${d.livestock.parent13EnvelopeTotalMax.toLocaleString('en-IN')} head).`,
          ],
          interpretations: [
            `Classified as "${d.developmentTier}" within a state displaying a ${econ.pciMaxToMinRatio}x per-capita max-to-min spread (Gini ${econ.districtPciGini}).`,
          ],
          recommendations: [
            `Benchmark ${d.districtName} against peers in the same regional/density cohort and require district ASI/PLFS ingestion prior to setting sector-specific employment targets.`,
          ],
        };
      }

      case 'investment_opportunity_discovery':
        return {
          verifiedFacts: [
            `Top 5 districts generate ${econ.top5DistrictSharePct}% of AP FY 2023–24 GDDP vs ${econ.bottom5DistrictSharePct}% for the bottom 5 districts.`,
            `AP State Capital Outlay increased from Rs 7,244 Cr (2022–23 Actuals) to Rs 32,713 Cr (2024–25 BE), while historical capex execution averaged ${fiscal.historicalCapexExecutionPct}% (2017–2023).`,
          ],
          derivedCalculations: [
            `Under the transparent 10-factor heuristic framework, #1 ${topDistrict.districtName} scores ${topDistrict.districtInvestmentPriorityIndex}/100 (risk-adjusted ${topDistrict.riskAdjustedScore}/100); focus district ${focusRank?.districtName ?? topDistrict.districtName} scores ${focusRank?.districtInvestmentPriorityIndex ?? topDistrict.districtInvestmentPriorityIndex}/100 (${focusRank?.priorityBand}).`,
            `Top-ranked sector in the heuristic Sector Opportunity Index is ${this.prioritization.sectorRankings[0].sectorName} (${this.prioritization.sectorRankings[0].sectorOpportunityIndex}/100).`,
          ],
          explicitAssumptions: [
            `The 10-factor Investment Priority Index is explicitly a heuristic decision-support framework (NOT an official Government of AP ranking); district DPIIT IEM, RBI CD ratios, and APIIC land availability remain pending.`,
          ],
          interpretations: [
            `Anchor coastal corridors (VCIC North, Capital Delta, CBIC South) offer immediate scale and market density, whereas the 6 Catch-Up Priority districts (<75% AP PCI) require catalytic public social, agro-livestock, and MSME investments.`,
          ],
          recommendations: [
            `Structure blended finance (private anchor capital in Tier 1–2 corridors paired with state/CSS public infrastructure in Tier 4 Catch-Up zones) while monitoring FRBM fiscal headroom (4.4%–4.6% deficit vs 3.5% norm).`,
          ],
        };

      case 'economic_scenario_analysis': {
        const targets = this.profiles.map((p) => ({
          districtId: p.districtId,
          districtName: p.districtName,
          base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
          region: p.region,
        }));
        const sim = runInvestmentScenarioModel(
          getDefaultScenarioConfig('Baseline', focus?.districtId ?? 'all-26', 'industrial_manufacturing'),
          targets
        );
        return {
          verifiedFacts: [
            `Scenario baseline is anchored strictly to verified FY 2023–24 DES output of Rs ${sim.base2023_24OutputCr.toLocaleString('en-IN')} Cr for ${sim.targetName}.`,
            `State fiscal benchmark: FY 2024–25 BE Capital Outlay stands at Rs 32,713 Cr with CAG off-budget borrowings of Rs ${fiscal.cagOffBudgetBorrowingsCr.toLocaleString('en-IN')} Cr (as of 2022-03-31).`,
          ],
          derivedCalculations: [
            `Baseline scenario (Rs ${sim.config.investmentAmountCr.toLocaleString('en-IN')} Cr over ${sim.config.implementationPeriodYears} yrs at ${sim.config.baseRealGrowthRatePct}% real CAGR) yields conditional 2034 output of Rs ${sim.projection2034.projectedOutputRealCr.toLocaleString('en-IN')} Cr (±${sim.projection2034.uncertaintyPct}%) and 2047 output of Rs ${sim.projection2047.projectedOutputRealCr.toLocaleString('en-IN')} Cr (±${sim.projection2047.uncertaintyPct}%).`,
            `Indicative employment potential under ${sim.config.employmentJobsPerCr} direct jobs/Rs Cr assumption: ${sim.indicativeEmploymentPotential.totalIndicativeJobs.toLocaleString('en-IN')} total indicative jobs.`,
          ],
          explicitAssumptions: [
            `Conditional constant-price FY 2023–24 calculation — NOT a guaranteed or causal forecast. Realization factor (0.88 in Baseline), sectoral ICOR, and jobs/Cr are explicit configurable assumptions.`,
          ],
          interpretations: [
            `Sensitivity testing shows ±1.5 pp variation in real CAGR shifts 2047 conditional output significantly more than ±20% capital-productivity swings, emphasizing sustained multi-decade productivity reform over one-time capex.`,
          ],
          recommendations: [
            `Stress-test every major capital proposal against the Conservative scenario (6.2% real CAGR, 0.72 realization factor reflecting historical 51% capex execution) before fiscal commitment.`,
          ],
        };
      }

      case 'policy_executive_report':
      case 'economic_analysis':
      default: {
        const base2047 =
          this.store.advancedIntelligence.forecastScenarios2031AndVision2047.stateVision2047Scenarios.find(
            (s) => s.scenario === 'Baseline'
          )!;
        return {
          verifiedFacts: [
            `Andhra Pradesh FY 2023–24 verified nominal GDDP across 26 districts is Rs ${econ.stateTotalGddpCr.toLocaleString('en-IN')} Cr; weighted state PCI is Rs ${econ.stateAvgPerCapitaRs.toLocaleString('en-IN')} vs All-India Rs ${econ.indiaPerCapita2023_24Rs.toLocaleString('en-IN')}.`,
            `FY 2024–25 FAE State GVA shares: Services 41.53% (+8.53% real), Agriculture & Allied 35.29% (+10.70% real), Industry 23.18% (+6.58% real).`,
            `State Fiscal Deficit stood at 4.4% of GSDP (2023–24 Actuals), 4.6% (2024–25 RE), and 4.4% (2025–26 BE), above the 3.5% FRBM ceiling.`,
          ],
          derivedCalculations: [
            `Regional output shares: Coastal Andhra 51.29% (Rs 7,29,419 Cr), Rayalaseema 29.55% (Rs 4,20,175 Cr), North Andhra 19.16% (Rs 2,72,502 Cr).`,
            `Vision 2047 conditional Baseline (7.8% real CAGR, constant FY 2023–24 INR) projects Rs ${base2047.state2047RealGsdpLakhCr} lakh Cr (uncertainty band Rs ${base2047.state2047RangeLowLakhCr}–${base2047.state2047RangeHighLakhCr} lakh Cr, ±${base2047.uncertaintyBandPctAt2047}%).`,
          ],
          explicitAssumptions: [
            `26-district sectoral GVA, audited district CFMS fiscal accounts, and 26-district 2019 livestock actuals are NOT fabricated; Vision 2047 projections are conditional illustrative scenarios.`,
          ],
          interpretations: [
            `Andhra Pradesh combines strong coastal economic density (Rs 11.63 Cr/km²) and agricultural momentum (+10.70% real) with pronounced spatial disparity (3.43x PCI ratio) and tight state fiscal headroom.`,
          ],
          recommendations: [
            `Adopt a dual-track Vision 2047 strategy: accelerate private-led industrial/port/IT investment in top corridors while lifting capex execution above 51% and directing targeted convergence funds to the 6 Catch-Up Priority districts.`,
          ],
        };
      }
    }
  }
}
