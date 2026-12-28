import React, { useEffect, useMemo, useState } from 'react';
import { Phase6ForecastPanel } from './phase6/Phase6ForecastPanel';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { CheckCircle2, Cloud, Lock, Save } from 'lucide-react';
import type { ComputedDistrictAnalytics } from '../types/economic';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  listUserRiskReviews,
  upsertRiskReview,
  type CloudRiskReviewRecord,
} from '../services/firestoreService';
import { DEV_CLASSES, runFullMlPipeline } from '../ml/index';
import { useDistrictSpatialContext } from '../hooks/useSpatialContext';
import { SpatialContextStrip } from './gis/SpatialContextStrip';
import { MlGovernancePanel } from './ml/MlGovernancePanel';

interface MlXaiRiskModuleProps {
  analytics: ComputedDistrictAnalytics[];
  selectedDistrictId: string;
  onSelectDistrict: (id: string) => void;
}

type MlLabTab = 'classification-shap' | 'pca-kmeans' | 'spatial-gcn' | 'anomaly-risk';

const CLUSTER_COLORS: Record<number, string> = {
  0: '#1d4ed8',
  1: '#059669',
  2: '#d97706',
  3: '#dc2626',
  4: '#7c3aed',
  5: '#0891b2',
};

export const MlXaiRiskModule: React.FC<MlXaiRiskModuleProps> = ({
  analytics,
  selectedDistrictId,
  onSelectDistrict,
}) => {
  const { authReady, user, isAdmin } = useFirebase();
  const isCloudSignedIn = Boolean(authReady && user?.emailVerified);

  const [activeTab, setActiveTab] = useState<MlLabTab>('classification-shap');
  const [kClusters, setKClusters] = useState<number>(4);
  const [cvFolds, setCvFolds] = useState<number>(4);
  const [activeModelId, setActiveModelId] = useState<'random_forest' | 'gbdt'>('random_forest');

  const [riskFilter, setRiskFilter] = useState<'All' | 'Outliers' | 'High+Critical'>('All');
  const [reviewedIds, setReviewedIds] = useState<string[]>([]);
  const [cloudReviews, setCloudReviews] = useState<Record<string, CloudRiskReviewRecord>>({});
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingDistrictId, setSavingDistrictId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.emailVerified) {
      setCloudReviews({});
      return;
    }
    let active = true;
    listUserRiskReviews(user.uid)
      .then((rows) => {
        if (!active) return;
        const map: Record<string, CloudRiskReviewRecord> = {};
        const drafts: Record<string, string> = {};
        for (const r of rows) {
          map[r.districtId] = r;
          drafts[r.districtId] = r.analystNote;
        }
        setCloudReviews(map);
        setNoteDrafts((prev) => ({ ...drafts, ...prev }));
      })
      .catch((err) => {
        if (!active) return;
        setReviewError(err instanceof Error ? err.message : 'Unable to load cloud risk reviews.');
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const mlPipeline = useMemo(
    () => runFullMlPipeline(analytics, { kClusters, cvFolds, seed: 2026 }),
    [analytics, kClusters, cvFolds]
  );

  const selected = useMemo(
    () => analytics.find((a) => a.district.id === selectedDistrictId) ?? analytics[0],
    [analytics, selectedDistrictId]
  );

  const { pcaKmeans, classificationShap, isolationForest, spatialGnn } = mlPipeline;

  const activeClassifier = useMemo(
    () =>
      classificationShap.models.find((m) => m.modelId === activeModelId) ??
      classificationShap.models[0],
    [classificationShap.models, activeModelId]
  );

  const selectedOofPred = useMemo(
    () => activeClassifier.outOfFoldPredictions.find((p) => p.districtId === selected.district.id),
    [activeClassifier, selected.district.id]
  );

  const selectedShap = classificationShap.districtShap[selected.district.id];
  const selectedIso = isolationForest.scoresByDistrict[selected.district.id];
  const selectedGnn = useMemo(
    () => spatialGnn.predictions.find((p) => p.districtId === selected.district.id),
    [spatialGnn.predictions, selected.district.id]
  );

  const gnnChartRows = useMemo(() => {
    return [...spatialGnn.predictions]
      .sort((a, b) => b.actualGrowthPct - a.actualGrowthPct)
      .slice(0, 14)
      .map((p) => ({
        districtId: p.districtId,
        name: p.districtName.length > 14 ? `${p.districtName.slice(0, 12)}…` : p.districtName,
        fullName: p.districtName,
        actual: p.actualGrowthPct,
        gcn: p.gcnPredictedGrowthPct,
        mlp: p.mlpPredictedGrowthPct,
      }));
  }, [spatialGnn.predictions]);

  const riskRows = useMemo(() => {
    return analytics
      .filter((a) => {
        const iso = isolationForest.scoresByDistrict[a.district.id];
        if (riskFilter === 'Outliers') return Boolean(iso?.isOutlier || a.isAnomaly);
        if (riskFilter === 'High+Critical') {
          return a.riskLevel === 'High' || a.riskLevel === 'Critical';
        }
        return true;
      })
      .sort((a, b) => {
        const isoA = isolationForest.scoresByDistrict[a.district.id]?.anomalyScore ?? 0;
        const isoB = isolationForest.scoresByDistrict[b.district.id]?.anomalyScore ?? 0;
        if (riskFilter === 'Outliers') return isoB - isoA;
        return b.compositeRiskScore - a.compositeRiskScore;
      });
  }, [analytics, isolationForest.scoresByDistrict, riskFilter]);

  const handleSaveCloudReview = async (
    row: ComputedDistrictAnalytics,
    nextStatus: CloudRiskReviewRecord['status']
  ) => {
    if (!isCloudSignedIn || !user) {
      setReviewedIds((prev) =>
        prev.includes(row.district.id)
          ? prev.filter((x) => x !== row.district.id)
          : [...prev, row.district.id]
      );
      return;
    }

    const existing = cloudReviews[row.district.id];
    if (existing?.status === 'resolved' && !isAdmin) return;

    setSavingDistrictId(row.district.id);
    setReviewError(null);
    try {
      const saved = await upsertRiskReview({
        ownerId: user.uid,
        districtId: row.district.id,
        districtName: row.district.name,
        status: nextStatus,
        analystNote: noteDrafts[row.district.id] ?? existing?.analystNote ?? '',
        riskScoreAtReview: row.compositeRiskScore,
        existingReviewId: existing?.id,
      });
      setCloudReviews((prev) => ({ ...prev, [row.district.id]: saved }));
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to save risk review.');
    } finally {
      setSavingDistrictId(null);
    }
  };

  const { context: spatialContext } = useDistrictSpatialContext(selectedDistrictId, analytics);

  return (
    <div className="space-y-6">
      <SpatialContextStrip context={spatialContext} workspaceFocus="risk" />
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Trained Machine Learning Engine · Chapters 18–20, 24 &amp; 25 · 10 Leak-Free Predictors &amp; Fold-Isolated Validation
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            ML Lab, Game-Theoretic SHAP, Spatial GCN &amp; Anomaly Desk
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <label htmlFor="xai-district" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Inspect District
            </label>
            <select
              id="xai-district"
              value={selectedDistrictId}
              onChange={(e) => onSelectDistrict(e.target.value)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
            >
              {analytics.map((a) => (
                <option key={a.district.id} value={a.district.id}>
                  {a.district.name} ({a.devClass})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <MlGovernancePanel
        analytics={analytics}
        selectedDistrictId={selectedDistrictId}
        isolationForest={isolationForest}
      />

      {/* Primary Workspace Sub-Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="ML Lab modules"
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
        >
          {(
            [
              { id: 'classification-shap', label: 'Classification & SHAP' },
              { id: 'pca-kmeans', label: 'PCA & K-Means++' },
              { id: 'spatial-gcn', label: 'Spatial GCN Spillover' },
              { id: 'anomaly-risk', label: 'Isolation Forest & Risk Queue' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          {activeTab === 'pca-kmeans' ? (
            <div className="flex items-center gap-1.5">
              <span>Clusters (k):</span>
              {[3, 4, 5, 6].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKClusters(k)}
                  className={`px-2 py-1 font-mono rounded-md border transition-colors ${
                    kClusters === k
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  k={k}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <span>CV Folds:</span>
              {[3, 4, 5].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setCvFolds(f)}
                  className={`px-2 py-1 font-mono rounded-md border transition-colors ${
                    cvFolds === f
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {f}-Fold
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* TAB 1: CLASSIFICATION & GAME-THEORETIC SHAP */}
      {activeTab === 'classification-shap' && (
        <div className="space-y-6">
          {/* Model Comparison Strip */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {classificationShap.models.map((model) => {
              const isSelected = model.modelId === activeClassifier.modelId;
              return (
                <button
                  key={model.modelId}
                  type="button"
                  onClick={() => setActiveModelId(model.modelId)}
                  className={`text-left bg-white dark:bg-slate-900 rounded-xl p-5 border transition-colors ${
                    isSelected
                      ? 'border-blue-600 dark:border-blue-500 ring-1 ring-blue-600/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-slate-50">{model.name}</h2>
                    <span className="text-[11px] font-mono text-blue-700 dark:text-blue-400">
                      {isSelected ? 'Active Matrix View' : 'Click to Inspect'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{model.hyperparameters}</p>

                  <div className="mt-4 grid grid-cols-4 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">CV Accuracy</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                        {(model.accuracy * 100).toFixed(1)}%
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Macro-F1</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                        {model.macroF1.toFixed(3)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Precision</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {model.macroPrecision.toFixed(3)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Recall</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {model.macroRecall.toFixed(3)}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Local SHAP Waterfall + Confusion Matrix */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Local Permutation Shapley Waterfall */}
            <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Game-Theoretic Permutation Shapley (48 Coalitions · Random Forest DEI Regressor)
                  </p>
                  <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                    Local SHAP Attribution — {selected.district.name}
                  </h2>
                </div>
                <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  RF Reg CV RMSE {classificationShap.regressorCvRmse} · R² {classificationShap.regressorCvR2}
                </div>
              </div>

              {selectedShap && (
                <>
                  <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono tabular-nums">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 px-3 py-2">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Base φ₀</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {selectedShap.baseValuePhi0.toFixed(2)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 px-3 py-2">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Predicted f(x)</span>
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        {selectedShap.predictedDei.toFixed(2)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 px-3 py-2">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Actual DEI</span>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {selectedShap.actualDei.toFixed(1)}
                      </span>
                    </div>
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800 px-3 py-2">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Efficiency Residual</span>
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {selectedShap.efficiencyResidual.toFixed(4)}
                      </span>
                    </div>
                  </div>

                  <div className="h-72 w-full mt-4">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={selectedShap.contributions}
                        layout="vertical"
                        margin={{ top: 4, right: 20, left: 24, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" horizontal={false} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} />
                        <YAxis type="category" dataKey="feature" width={132} tick={{ fontSize: 11, fill: '#475569' }} />
                        <ReferenceLine x={0} stroke="#64748b" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#0f172a',
                            border: '1px solid #334155',
                            borderRadius: '8px',
                            color: '#f8fafc',
                            fontSize: '12px',
                          }}
                          formatter={(val: unknown, _name: unknown, item: { payload?: { rawValue?: number } }) => [
                            `${Number(val) >= 0 ? '+' : ''}${Number(val).toFixed(3)} DEI pts (Raw: ${item?.payload?.rawValue})`,
                            'Shapley φᵢ',
                          ]}
                        />
                        <Bar dataKey="shapValue" radius={[3, 3, 3, 3]}>
                          {selectedShap.contributions.map((entry) => (
                            <Cell key={entry.featureKey} fill={entry.shapValue >= 0 ? '#059669' : '#dc2626'} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </>
              )}
            </div>

            {/* Right Column: Confusion Matrix + Global Mean |SHAP| */}
            <div className="xl:col-span-5 space-y-6">
              {/* 4x4 Stratified Out-of-Fold Confusion Matrix */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                      Out-of-Fold Confusion Matrix ({activeClassifier.name})
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Rows = Actual Tier · Columns = {activeClassifier.cvFolds}-Fold Predicted Tier (n = 26)
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-center border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 px-2 text-left font-sans font-medium">Actual \ Pred</th>
                        {DEV_CLASSES.map((cls) => (
                          <th key={cls} className="py-2 px-2 font-semibold">
                            {cls.replace('Class ', 'C-')}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeClassifier.confusionMatrix.map((row, rIdx) => (
                        <tr key={DEV_CLASSES[rIdx]}>
                          <td className="py-2 px-2 text-left font-sans font-semibold text-slate-700 dark:text-slate-300">
                            {DEV_CLASSES[rIdx]}
                          </td>
                          {row.map((val, cIdx) => {
                            const isDiag = rIdx === cIdx;
                            return (
                              <td
                                key={`${rIdx}-${cIdx}`}
                                className={`py-2 px-2 font-semibold ${
                                  isDiag && val > 0
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                    : !isDiag && val > 0
                                    ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400'
                                    : 'text-slate-400 dark:text-slate-600'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {selectedOofPred && (
                  <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <span className="text-slate-600 dark:text-slate-400">
                      {selected.district.name} OOF Prediction:
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {selectedOofPred.predictedClass} ({selectedOofPred.confidencePct}% conf) · Actual{' '}
                      {selectedOofPred.actualClass}
                    </span>
                  </div>
                )}
              </div>

              {/* Global Mean |SHAP| Importance */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  Global Mean |SHAP| Feature Importance
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
                  Average absolute marginal contribution across all 26 districts (DEI points)
                </p>
                <div className="space-y-2">
                  {classificationShap.globalShapImportance.slice(0, 7).map((item) => {
                    const maxImp = classificationShap.globalShapImportance[0]?.meanAbsShap || 1;
                    const widthPct = Math.max(4, (item.meanAbsShap / maxImp) * 100);
                    return (
                      <div key={item.featureKey} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-700 dark:text-slate-300">{item.feature}</span>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                            {item.meanAbsShap.toFixed(3)}
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-700 dark:bg-blue-500 rounded-full"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: EXACT JACOBI PCA & K-MEANS++ */}
      {activeTab === 'pca-kmeans' && (
        <div className="space-y-6">
          {/* PCA & K-Means++ KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">PC1 + PC2 Explained Variance</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {pcaKmeans.components[1]?.cumulativeVariancePct.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                PC1 {pcaKmeans.components[0]?.explainedVariancePct}% · PC2 {pcaKmeans.components[1]?.explainedVariancePct}%
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mean Silhouette (k={kClusters})</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                {pcaKmeans.activeSilhouette.toFixed(3)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Range [-1, 1] · Higher is better</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Davies-Bouldin Index</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {pcaKmeans.activeDaviesBouldin.toFixed(3)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Lower indicates tighter clusters</p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Within-Cluster Inertia</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {pcaKmeans.activeInertia.toFixed(1)}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Best of 12 K-Means++ restarts</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* True Covariance PCA Scatter Plot */}
            <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    Jacobi Covariance PCA Projection &amp; K-Means++ Clusters (k={kClusters})
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Exact eigendecomposition of standardized 10-feature covariance matrix · Click any district node to inspect
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  10 Standardized Features
                </span>
              </div>

              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 12, right: 16, left: -12, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" />
                    <XAxis
                      type="number"
                      dataKey="pc1"
                      name={`PC1 (${pcaKmeans.components[0]?.explainedVariancePct}%)`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <YAxis
                      type="number"
                      dataKey="pc2"
                      name={`PC2 (${pcaKmeans.components[1]?.explainedVariancePct}%)`}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                    />
                    <ZAxis type="number" dataKey="gddpCurrentCr" range={[70, 340]} name="GDDP" />
                    <ReferenceLine x={0} stroke="#94a3b8" strokeDasharray="3 3" />
                    <ReferenceLine y={0} stroke="#94a3b8" strokeDasharray="3 3" />
                    <Tooltip
                      cursor={{ strokeDasharray: '3 3' }}
                      content={({ active, payload }) => {
                        if (!active || !payload || !payload.length) return null;
                        const p = payload[0].payload as (typeof pcaKmeans.points)[number];
                        return (
                          <div className="bg-slate-900 text-slate-50 border border-slate-700 rounded-lg px-3 py-2 text-xs">
                            <p className="font-semibold">{p.districtName}</p>
                            <p className="text-slate-300">{p.clusterLabel}</p>
                            <p className="font-mono tabular-nums text-blue-300 mt-1">
                              PC1 {p.pc1} · PC2 {p.pc2} · Silhouette {p.silhouetteValue}
                            </p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={pcaKmeans.points}
                      cursor="pointer"
                      onClick={(pt) => {
                        const payload = (pt as { payload?: { districtId?: string } })?.payload;
                        if (payload?.districtId) onSelectDistrict(payload.districtId);
                      }}
                    >
                      {pcaKmeans.points.map((entry) => (
                        <Cell
                          key={entry.districtId}
                          fill={CLUSTER_COLORS[entry.clusterId] || '#64748b'}
                          stroke={entry.districtId === selectedDistrictId ? '#0f172a' : '#ffffff'}
                          strokeWidth={entry.districtId === selectedDistrictId ? 2.5 : 1}
                        />
                      ))}
                    </Scatter>
                  </ScatterChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                {pcaKmeans.clusterSummaries.map((cs) => (
                  <div
                    key={cs.clusterId}
                    className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-100 dark:border-slate-800"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: CLUSTER_COLORS[cs.clusterId] || '#64748b' }}
                      />
                      <span className="truncate font-medium text-slate-800 dark:text-slate-200">
                        {cs.label} ({cs.count})
                      </span>
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400 shrink-0 ml-2">
                      DEI {cs.meanDei}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: PCA Loadings & K-Selection Table */}
            <div className="xl:col-span-5 space-y-6">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  PCA Eigenvalues &amp; Top Feature Loadings
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-2">Axis</th>
                        <th className="py-2 px-2 text-right">Var %</th>
                        <th className="py-2 px-2 text-right">Cum %</th>
                        <th className="py-2 pl-2">Primary Loadings</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {pcaKmeans.components.map((comp) => (
                        <tr key={comp.component}>
                          <td className="py-2 pr-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                            {comp.component}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400">
                            {comp.explainedVariancePct.toFixed(1)}%
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {comp.cumulativeVariancePct.toFixed(1)}%
                          </td>
                          <td className="py-2 pl-2 text-[11px] text-slate-600 dark:text-slate-400">
                            {comp.topLoadings
                              .slice(0, 2)
                              .map((l) => `${l.feature} (${l.loading >= 0 ? '+' : ''}${l.loading})`)
                              .join(', ')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  K-Means++ Cluster Cardinality Diagnostics (k = 3..6)
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 font-sans text-slate-500 dark:text-slate-400">
                        <th className="py-2 pr-2">k</th>
                        <th className="py-2 px-2 text-right">Silhouette</th>
                        <th className="py-2 px-2 text-right">Davies-Bouldin</th>
                        <th className="py-2 pl-2 text-right">Inertia</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {pcaKmeans.kDiagnostics.map((row) => (
                        <tr
                          key={row.k}
                          onClick={() => setKClusters(row.k)}
                          className={`cursor-pointer ${
                            row.k === kClusters
                              ? 'bg-blue-50/70 dark:bg-blue-950/30 font-semibold'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                          }`}
                        >
                          <td className="py-2 pr-2 text-slate-900 dark:text-slate-100">k = {row.k}</td>
                          <td className="py-2 px-2 text-right text-emerald-700 dark:text-emerald-400">
                            {row.silhouetteScore.toFixed(3)}
                          </td>
                          <td className="py-2 px-2 text-right text-slate-700 dark:text-slate-300">
                            {row.daviesBouldinIndex.toFixed(3)}
                          </td>
                          <td className="py-2 pl-2 text-right text-slate-600 dark:text-slate-400">
                            {row.inertia.toFixed(1)}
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
      )}

      {/* TAB 3: SPATIAL GRAPH CONVOLUTIONAL NETWORK (GCN) VS NON-SPATIAL MLP */}
      {activeTab === 'spatial-gcn' && (
        <div className="space-y-6">
          {/* Ablation Benchmark Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Spatial GCN OOF RMSE</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400">
                {spatialGnn.gcnOofRmse.toFixed(3)} pp
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                MAE {spatialGnn.gcnOofMae.toFixed(3)} · R² {spatialGnn.gcnOofR2.toFixed(3)}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Non-Spatial MLP Baseline RMSE</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {spatialGnn.mlpBaselineOofRmse.toFixed(3)} pp
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                MAE {spatialGnn.mlpBaselineOofMae.toFixed(3)} · R² {spatialGnn.mlpBaselineOofR2.toFixed(3)}
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Spatial Graph Gain vs MLP</p>
              <p
                className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
                  spatialGnn.rmseImprovementPct >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-amber-700 dark:text-amber-400'
                }`}
              >
                {spatialGnn.rmseImprovementPct >= 0 ? '+' : ''}
                {spatialGnn.rmseImprovementPct.toFixed(1)}%
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Identical architecture &amp; {spatialGnn.cvFolds}-fold splits
              </p>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Adjacency Graph Topology</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-50">
                {spatialGnn.graphNodes} / {spatialGnn.graphEdges}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">District Nodes / Contiguity Edges</p>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* GCN vs MLP vs Actual Chart */}
            <div className="xl:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                  Out-of-Fold Real GDDP Growth Prediction: Spatial GCN vs Non-Spatial MLP
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {spatialGnn.architecture} · Target: {spatialGnn.targetVariable} (Top 14 districts by growth)
                </p>
              </div>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={gnnChartRows} margin={{ top: 10, right: 16, left: -8, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" vertical={false} />
                    <XAxis
                      dataKey="name"
                      angle={-30}
                      textAnchor="end"
                      interval={0}
                      height={54}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                    />
                    <YAxis unit="%" tick={{ fontSize: 11, fill: '#64748b' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, name: unknown) => [`${val}%`, String(name)]}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="actual" name="Actual Growth %" fill="#0f172a" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="gcn" name="Spatial GCN OOF %" fill="#1d4ed8" radius={[2, 2, 0, 0]} />
                    <Bar dataKey="mlp" name="Non-Spatial MLP OOF %" fill="#94a3b8" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Selected District Neighbor Spillover Panel */}
            <div className="xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Spatial Message-Passing Breakdown</p>
                <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                  {selected.district.name} Spillover Profile
                </h2>
              </div>

              {selectedGnn && (
                <>
                  <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                    <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Actual Growth</span>
                      <span className="text-base font-bold text-slate-900 dark:text-slate-100">
                        {selectedGnn.actualGrowthPct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">GCN OOF Pred</span>
                      <span className="text-base font-bold text-blue-700 dark:text-blue-400">
                        {selectedGnn.gcnPredictedGrowthPct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">MLP Baseline</span>
                      <span className="text-base font-bold text-slate-700 dark:text-slate-300">
                        {selectedGnn.mlpPredictedGrowthPct.toFixed(2)}%
                      </span>
                    </div>
                    <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Neighbor Spillover</span>
                      <span
                        className={`text-base font-bold ${
                          selectedGnn.neighborSpilloverEffectPct >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {selectedGnn.neighborSpilloverEffectPct >= 0 ? '+' : ''}
                        {selectedGnn.neighborSpilloverEffectPct.toFixed(2)} pp
                      </span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                      Strongest Normalized Contiguity Weights (Ãᵢⱼ)
                    </h3>
                    <div className="space-y-1.5 text-xs">
                      {selectedGnn.topNeighbors.map((nbr) => (
                        <div
                          key={nbr.districtName}
                          className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-0"
                        >
                          <span className="text-slate-700 dark:text-slate-300">{nbr.districtName}</span>
                          <span className="font-mono tabular-nums font-semibold text-blue-700 dark:text-blue-400">
                            {nbr.weight.toFixed(3)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ISOLATION FOREST & FIRESTORE RISK REVIEW QUEUE */}
      {activeTab === 'anomaly-risk' && (
        <div className="space-y-6">
          {/* Isolation Forest Summary + Top Outliers Chart */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <div className="xl:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Liu, Ting &amp; Zhou Isolation Forest · s(x, n) = 2^(−E[h(x)] / c(n))
                </p>
                <h2 className="mt-0.5 text-base font-bold text-slate-900 dark:text-slate-50">
                  Multivariate Structural Anomaly Detection
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                  <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Ensemble</span>
                  <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {isolationForest.nTrees} iTrees · ψ={isolationForest.subsampleSize}
                  </span>
                </div>
                <div className="rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3">
                  <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400">Outliers (s ≥ {isolationForest.threshold})</span>
                  <span className="text-sm font-bold text-amber-700 dark:text-amber-400">
                    {isolationForest.outlierCount} of 26 Districts
                  </span>
                </div>
              </div>

              {selectedIso && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Selected: {selectedIso.districtName}
                  </p>
                  <p className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    Anomaly Score s(x,n):{' '}
                    <span
                      className={
                        selectedIso.isOutlier
                          ? 'text-red-600 dark:text-red-400 font-bold'
                          : 'text-emerald-700 dark:text-emerald-400 font-semibold'
                      }
                    >
                      {selectedIso.anomalyScore.toFixed(4)}
                    </span>{' '}
                    · Avg Path {selectedIso.avgPathLength}
                  </p>
                  <p className="text-slate-500 dark:text-slate-400">
                    Primary Structural Driver: <span className="font-medium text-slate-800 dark:text-slate-200">{selectedIso.driverFeature}</span>{' '}
                    <span className="font-mono tabular-nums">
                      ({selectedIso.driverZScore >= 0 ? '+' : ''}
                      {selectedIso.driverZScore}σ)
                    </span>
                  </p>
                </div>
              )}
            </div>

            <div className="xl:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-baseline justify-between mb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  Top 10 Highest Isolation Forest Structural Anomaly Scores
                </h2>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Threshold = {isolationForest.threshold}
                </span>
              </div>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={isolationForest.rankedScores.slice(0, 10)}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 24, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" className="dark:opacity-15" horizontal={false} />
                    <XAxis type="number" domain={[0.35, 0.75]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis type="category" dataKey="districtName" width={125} tick={{ fontSize: 11, fill: '#475569' }} />
                    <ReferenceLine x={isolationForest.threshold} stroke="#dc2626" strokeDasharray="4 4" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '8px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                      formatter={(val: unknown, _name: unknown, item: { payload?: { driverFeature?: string; driverZScore?: number } }) => [
                        `${Number(val).toFixed(4)} (Driver: ${item?.payload?.driverFeature} ${item?.payload?.driverZScore}σ)`,
                        's(x, n)',
                      ]}
                    />
                    <Bar dataKey="anomalyScore" radius={[3, 3, 3, 3]}>
                      {isolationForest.rankedScores.slice(0, 10).map((entry) => (
                        <Cell key={entry.districtId} fill={entry.isOutlier ? '#dc2626' : '#1d4ed8'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Firestore-Synced Human-in-the-Loop Economic Risk & Anomaly Queue */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    Human-in-the-Loop Risk &amp; Isolation Forest Review Queue (Chapter 25)
                  </h2>
                  {isCloudSignedIn && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 dark:text-blue-400">
                      <Cloud className="w-3 h-3" />
                      Firestore Synced
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Combines trained Isolation Forest s(x,n) outlier detection with composite climate/infra risk scoring and persistent Firestore analyst workflows
                </p>
                {reviewError && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{reviewError}</p>
                )}
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 rounded-lg">
                {(
                  [
                    { id: 'All', label: 'All 26 Districts' },
                    { id: 'Outliers', label: 'iForest & Stat Flags' },
                    { id: 'High+Critical', label: 'High & Critical Risk' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRiskFilter(tab.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      riskFilter === tab.id
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 font-semibold text-slate-600 dark:text-slate-400">
                    <th className="py-3 px-4">District</th>
                    <th className="py-3 px-4 text-right">iForest s(x,n)</th>
                    <th className="py-3 px-4 text-right">Risk Score</th>
                    <th className="py-3 px-4">Severity</th>
                    <th className="py-3 px-4">Primary Driver / Analyst Note</th>
                    <th className="py-3 px-4 text-right">Analyst Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {riskRows.map((row) => {
                    const iso = isolationForest.scoresByDistrict[row.district.id];
                    const cloudReview = cloudReviews[row.district.id];
                    const isReviewedLocal = reviewedIds.includes(row.district.id);
                    const isLocked = Boolean(cloudReview?.status === 'resolved' && !isAdmin);
                    const isSaving = savingDistrictId === row.district.id;
                    const currentNote = noteDrafts[row.district.id] ?? cloudReview?.analystNote ?? '';

                    return (
                      <tr
                        key={row.district.id}
                        onClick={() => onSelectDistrict(row.district.id)}
                        className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {row.district.name}
                          <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                            {row.district.region} · Growth Z {row.zScoreGrowth >= 0 ? `+${row.zScoreGrowth.toFixed(2)}σ` : `${row.zScoreGrowth.toFixed(2)}σ`}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold">
                          <span
                            className={
                              iso?.isOutlier
                                ? 'text-red-600 dark:text-red-400'
                                : 'text-slate-700 dark:text-slate-300'
                            }
                          >
                            {iso ? iso.anomalyScore.toFixed(4) : '—'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {row.compositeRiskScore.toFixed(1)}
                        </td>
                        <td className="py-2.5 px-4 font-semibold whitespace-nowrap">
                          <span
                            className={
                              row.riskLevel === 'Critical'
                                ? 'text-red-600 dark:text-red-400'
                                : row.riskLevel === 'High'
                                ? 'text-amber-700 dark:text-amber-400'
                                : row.riskLevel === 'Medium'
                                ? 'text-slate-700 dark:text-slate-300'
                                : 'text-emerald-700 dark:text-emerald-400'
                            }
                          >
                            {row.riskLevel}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400" onClick={(e) => e.stopPropagation()}>
                          <p>
                            {iso
                              ? `${iso.isOutlier ? 'Outlier' : 'Normal'} · ${iso.driverFeature} (${iso.driverZScore >= 0 ? '+' : ''}${iso.driverZScore}σ)`
                              : row.anomalyReason ?? 'Within normal variance'}
                          </p>
                          {isCloudSignedIn && (
                            <input
                              type="text"
                              value={currentNote}
                              disabled={isLocked || isSaving}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [row.district.id]: e.target.value.slice(0, 500),
                                }))
                              }
                              placeholder="Add analyst review note (saved to Firestore)..."
                              className="mt-1.5 w-full max-w-xs px-2.5 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 disabled:opacity-60"
                            />
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                          {isCloudSignedIn ? (
                            <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                              {isLocked ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                  <Lock className="w-3 h-3" />
                                  Resolved
                                </span>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleSaveCloudReview(row, 'acknowledged')}
                                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                                      cloudReview?.status === 'acknowledged'
                                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <Save className="w-3 h-3" />
                                    Ack
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() => handleSaveCloudReview(row, 'escalated')}
                                    className={`px-2 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                                      cloudReview?.status === 'escalated'
                                        ? 'border-amber-600 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    Escalate
                                  </button>
                                  {cloudReview && (
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => handleSaveCloudReview(row, 'resolved')}
                                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border border-emerald-200 dark:border-emerald-900 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors"
                                    >
                                      <CheckCircle2 className="w-3 h-3" />
                                      Resolve
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSaveCloudReview(row, 'acknowledged')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                                isReviewedLocal
                                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              {isReviewedLocal ? 'Reviewed' : 'Acknowledge'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      <Phase6ForecastPanel districtId={selectedDistrictId} />
    </div>
  );
};
