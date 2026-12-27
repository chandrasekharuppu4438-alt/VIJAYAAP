import React, { useMemo, useState } from 'react';
import type { ComputedDistrictAnalytics, FinancialProjectInput } from '../../types/economic';
import {
  buildInvestmentOpportunityRegistry,
  computeNominalVsRealProjectMetrics,
  evaluateDistrictSuitability,
  evaluatePolicyRoiWithCounterfactual,
} from '../../data/unified/investmentIntelligence';
import { formatInrCrore } from '../../utils/analytics';

interface InvestmentGovernancePanelProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  projectInput: FinancialProjectInput;
}

export const InvestmentGovernancePanel: React.FC<InvestmentGovernancePanelProps> = ({
  analytics,
  selectedDistrictId,
  projectInput,
}) => {
  const [inflationPct, setInflationPct] = useState<number>(4.5);

  const opportunities = useMemo(
    () => buildInvestmentOpportunityRegistry(analytics),
    [analytics]
  );

  const suitability = useMemo(
    () => evaluateDistrictSuitability(selectedDistrictId, analytics),
    [selectedDistrictId, analytics]
  );

  const financialCmp = useMemo(
    () => computeNominalVsRealProjectMetrics(projectInput, inflationPct),
    [projectInput, inflationPct]
  );

  const policySummary = useMemo(
    () => evaluatePolicyRoiWithCounterfactual(analytics, selectedDistrictId, projectInput.sectorId),
    [analytics, selectedDistrictId, projectInput.sectorId]
  );

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Investment Screening, Suitability &amp; Policy Counterfactual Governance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {financialCmp.assumptionsDisclaimer}
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          Inflation (%):
          <input
            type="number"
            min={0}
            max={15}
            step={0.5}
            value={inflationPct}
            onChange={(e) => setInflationPct(Number(e.target.value) || 0)}
            className="w-16 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-[10px] text-slate-500">
            District Suitability ({suitability.districtName})
          </p>
          <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
            {suitability.compositeSuitabilityScore.toFixed(1)} / 100 ({suitability.provenance})
          </p>
          <p className="text-[10px] text-slate-500">{suitability.limitations}</p>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-[10px] text-slate-500">
            Nominal vs Real NPV (Fisher Real Rate: {financialCmp.realDiscountRatePct}%)
          </p>
          <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
            Nom: {formatInrCrore(financialCmp.nominalNpvCr)} · Real: {formatInrCrore(financialCmp.realNpvCr)}
          </p>
          <p className="text-[10px] text-slate-500">
            Downside (-15% Rev / +10% Opex): {formatInrCrore(financialCmp.downsideNpvCr)}
          </p>
        </div>

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 space-y-1">
          <p className="text-[10px] text-slate-500">Policy ROI Counterfactual (Scenario Only)</p>
          <p className="font-mono font-bold text-slate-900 dark:text-slate-100">
            +{formatInrCrore(policySummary.modelledScenarioNpvUpliftCr)} (+{policySummary.modelledIrrUpliftBps} bps)
          </p>
          <p className="text-[10px] text-slate-500">{policySummary.causationDisclaimer}</p>
        </div>
      </div>

      <div className="text-[11px] text-slate-500 dark:text-slate-400">
        <strong>Opportunity Registry ({opportunities.length} Illustrative Opportunities):</strong>{' '}
        All flagship slate entries are explicitly classified as{' '}
        <span className="font-mono">illustrative_opportunity</span> — no unverified projects are labeled officially approved.
      </div>
    </div>
  );
};
