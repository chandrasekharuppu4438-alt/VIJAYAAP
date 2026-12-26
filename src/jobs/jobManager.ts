import crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { AP_DISTRICTS } from '../data/apDistricts';
import { INVESTMENT_SECTORS } from '../data/apSupplemental';
import {
  computeAllDistrictAnalytics,
  DEFAULT_DEI_WEIGHTS,
  runMonteCarloSimulation,
} from '../utils/analytics';
import {
  runClassificationAndShap,
  runIsolationForest,
  runPcaAndKMeans,
  runSpatialGnnBenchmark,
} from '../ml/index';
import { buildPowerBiSemanticModel } from '../bi/semanticExport';

export type AsyncJobType = 'monte-carlo-batch' | 'ml-retrain' | 'bi-refresh';
export type AsyncJobStatus = 'queued' | 'running' | 'completed' | 'failed';

export interface AsyncJobPayload {
  type: AsyncJobType;
  districtId?: string;
  sectorId?: string;
  iterations?: number;
  kClusters?: number;
  cvFolds?: number;
  seed?: number;
}

export interface AsyncJobRecord {
  id: string;
  type: AsyncJobType;
  label: string;
  status: AsyncJobStatus;
  progressPct: number;
  stage: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  durationMs?: number;
  summary?: string;
  result?: Record<string, unknown>;
  error?: string;
}

export interface LiveJobEvent {
  eventType: 'job:queued' | 'job:progress' | 'job:completed' | 'job:failed';
  job: AsyncJobRecord;
}

const MAX_RETAINED_JOBS = 40;
const MAX_CONCURRENT_JOBS = 3;

function yieldEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

export class AsyncJobManager extends EventEmitter {
  private jobs: AsyncJobRecord[] = [];
  private activeCount = 0;
  private totalSubmitted = 0;
  private totalCompleted = 0;
  private totalFailed = 0;

  listJobs(): AsyncJobRecord[] {
    return this.jobs.map((j) => ({ ...j }));
  }

  getJob(id: string): AsyncJobRecord | undefined {
    const found = this.jobs.find((j) => j.id === id);
    return found ? { ...found } : undefined;
  }

  getStats() {
    return {
      activeJobs: this.activeCount,
      retainedJobs: this.jobs.length,
      totalSubmitted: this.totalSubmitted,
      totalCompleted: this.totalCompleted,
      totalFailed: this.totalFailed,
    };
  }

  private emitUpdate(
    eventType: LiveJobEvent['eventType'],
    job: AsyncJobRecord
  ): void {
    job.updatedAt = new Date().toISOString();
    this.emit('event', { eventType, job: { ...job } } satisfies LiveJobEvent);
  }

  enqueue(payload: AsyncJobPayload): AsyncJobRecord {
    if (this.activeCount >= MAX_CONCURRENT_JOBS) {
      throw new Error('MAX_CONCURRENCY_REACHED');
    }

    const now = new Date().toISOString();
    const id = `job-${crypto.randomBytes(6).toString('hex')}`;
    const label = this.buildJobLabel(payload);

    const record: AsyncJobRecord = {
      id,
      type: payload.type,
      label,
      status: 'queued',
      progressPct: 0,
      stage: 'Queued on server worker',
      createdAt: now,
      updatedAt: now,
    };

    this.jobs.unshift(record);
    if (this.jobs.length > MAX_RETAINED_JOBS) {
      this.jobs.length = MAX_RETAINED_JOBS;
    }

    this.totalSubmitted += 1;
    this.activeCount += 1;
    this.emitUpdate('job:queued', record);

    void this.executeJob(record, payload);
    return { ...record };
  }

  private buildJobLabel(payload: AsyncJobPayload): string {
    if (payload.type === 'monte-carlo-batch') {
      const dist = AP_DISTRICTS.find((d) => d.id === payload.districtId)?.name ?? 'Visakhapatnam';
      const sec = INVESTMENT_SECTORS.find((s) => s.id === payload.sectorId)?.name ?? 'Manufacturing';
      const iters = payload.iterations ?? 5000;
      return `Monte Carlo Batch (${iters.toLocaleString('en-IN')} trials · ${dist} · ${sec})`;
    }
    if (payload.type === 'ml-retrain') {
      return `Phase 4 ML Pipeline Retrain (k=${payload.kClusters ?? 4}, ${payload.cvFolds ?? 4}-Fold CV)`;
    }
    return 'Power BI Star Schema Snapshot & SHA-256 Refresh';
  }

  private async executeJob(job: AsyncJobRecord, payload: AsyncJobPayload): Promise<void> {
    const startedAt = Date.now();
    try {
      job.status = 'running';
      job.progressPct = 5;
      job.stage = 'Initializing deterministic compute context';
      this.emitUpdate('job:progress', job);
      await yieldEventLoop();

      if (payload.type === 'monte-carlo-batch') {
        await this.runMonteCarloBatch(job, payload);
      } else if (payload.type === 'ml-retrain') {
        await this.runMlRetrain(job, payload);
      } else {
        await this.runBiRefresh(job);
      }

      job.status = 'completed';
      job.progressPct = 100;
      job.completedAt = new Date().toISOString();
      job.durationMs = Date.now() - startedAt;
      this.totalCompleted += 1;
      this.emitUpdate('job:completed', job);
    } catch (err: unknown) {
      job.status = 'failed';
      job.completedAt = new Date().toISOString();
      job.durationMs = Date.now() - startedAt;
      job.error = err instanceof Error ? err.message : 'Compute job failed';
      job.stage = 'Execution failed';
      this.totalFailed += 1;
      this.emitUpdate('job:failed', job);
    } finally {
      this.activeCount = Math.max(0, this.activeCount - 1);
    }
  }

  private async runMonteCarloBatch(job: AsyncJobRecord, payload: AsyncJobPayload): Promise<void> {
    const district =
      AP_DISTRICTS.find((d) => d.id === payload.districtId) ?? AP_DISTRICTS[0];
    const sector =
      INVESTMENT_SECTORS.find((s) => s.id === payload.sectorId) ?? INVESTMENT_SECTORS[0];
    const totalIterations = Math.max(500, Math.min(10000, Math.round(payload.iterations ?? 4000)));
    const baseSeed = payload.seed ?? 2026;
    const batchSize = 500;
    const batches = Math.ceil(totalIterations / batchSize);

    let sumMean = 0;
    let sumP10 = 0;
    let sumMedian = 0;
    let sumP90 = 0;
    let sumProbPos = 0;
    let totalDone = 0;

    for (let b = 0; b < batches; b++) {
      const iters = Math.min(batchSize, totalIterations - totalDone);
      const batchRes = runMonteCarloSimulation(
        { ...sector.defaultProject, districtId: district.id },
        {
          iterations: iters,
          capexStdPct: 12,
          revenueStdPct: 14,
          opexStdPct: 10,
          discountRateRangePct: 1.5,
          seed: baseSeed + b * 97,
        }
      );

      sumMean += batchRes.meanNpvCr * iters;
      sumP10 += batchRes.p10NpvCr * iters;
      sumMedian += batchRes.medianNpvCr * iters;
      sumP90 += batchRes.p90NpvCr * iters;
      sumProbPos += batchRes.probPositivePct * iters;
      totalDone += iters;

      job.progressPct = Math.min(95, Math.round((totalDone / totalIterations) * 90) + 5);
      job.stage = `Simulated ${totalDone.toLocaleString('en-IN')} / ${totalIterations.toLocaleString('en-IN')} cash-flow paths`;
      this.emitUpdate('job:progress', job);
      await yieldEventLoop();
    }

    const meanNpvCr = Number((sumMean / totalDone).toFixed(2));
    const p10NpvCr = Number((sumP10 / totalDone).toFixed(2));
    const medianNpvCr = Number((sumMedian / totalDone).toFixed(2));
    const p90NpvCr = Number((sumP90 / totalDone).toFixed(2));
    const probPositivePct = Number((sumProbPos / totalDone).toFixed(1));

    job.stage = 'Completed Monte Carlo distribution synthesis';
    job.summary = `${district.name} (${sector.name}): Mean NPV ₹${meanNpvCr} Cr · P(NPV>0) ${probPositivePct}% · P10–P90 [₹${p10NpvCr}, ₹${p90NpvCr}] Cr`;
    job.result = {
      districtId: district.id,
      districtName: district.name,
      sectorId: sector.id,
      sectorName: sector.name,
      iterations: totalDone,
      meanNpvCr,
      p10NpvCr,
      medianNpvCr,
      p90NpvCr,
      probPositivePct,
    };
  }

  private async runMlRetrain(job: AsyncJobRecord, payload: AsyncJobPayload): Promise<void> {
    const kClusters = payload.kClusters ?? 4;
    const cvFolds = payload.cvFolds ?? 4;
    const seed = payload.seed ?? 2026;
    const analytics = computeAllDistrictAnalytics(AP_DISTRICTS, DEFAULT_DEI_WEIGHTS);

    job.progressPct = 20;
    job.stage = `Running Jacobi PCA & K-Means++ (k=${kClusters})`;
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();
    const pca = runPcaAndKMeans(analytics, kClusters, seed);

    job.progressPct = 48;
    job.stage = `Training Stratified ${cvFolds}-Fold RF & GBDT + Permutation SHAP`;
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();
    const clf = runClassificationAndShap(analytics, cvFolds, seed);

    job.progressPct = 74;
    job.stage = 'Scoring 26 districts with Liu-Ting-Zhou Isolation Forest';
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();
    const iso = runIsolationForest(analytics, 64, seed);

    job.progressPct = 92;
    job.stage = 'Benchmarking 2-Layer Spatial GCN vs Non-Spatial MLP';
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();
    const gnn = runSpatialGnnBenchmark(analytics, seed);

    const bestModel = clf.models[0];
    job.stage = 'Completed full Phase 4 ML retrain';
    job.summary = `Silhouette ${pca.activeSilhouette} · Best CV Macro-F1 ${bestModel.macroF1} · Outliers ${iso.outlierCount} · GCN RMSE ${gnn.gcnOofRmse} vs MLP ${gnn.mlpBaselineOofRmse}`;
    job.result = {
      kClusters,
      cvFolds,
      seed,
      silhouetteScore: pca.activeSilhouette,
      daviesBouldinIndex: pca.activeDaviesBouldin,
      bestClassifier: bestModel.name,
      bestMacroF1: bestModel.macroF1,
      isolationOutliers: iso.outlierCount,
      gcnOofRmse: gnn.gcnOofRmse,
      mlpBaselineOofRmse: gnn.mlpBaselineOofRmse,
    };
  }

  private async runBiRefresh(job: AsyncJobRecord): Promise<void> {
    job.progressPct = 45;
    job.stage = 'Compiling 5 Power BI Star Schema tables & DAX metadata';
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();

    const bundle = buildPowerBiSemanticModel();
    job.progressPct = 90;
    job.stage = 'Computing SHA-256 dataset provenance checksum';
    this.emitUpdate('job:progress', job);
    await yieldEventLoop();

    const totalRows = Object.values(bundle.tables).reduce((s, arr) => s + arr.length, 0);
    job.stage = 'Power BI semantic snapshot verified';
    job.summary = `5 tables (${totalRows} rows) refreshed · SHA-256 ${bundle.datasetSha256.slice(0, 14)}…`;
    job.result = {
      schemaVersion: bundle.schemaVersion,
      datasetSha256: bundle.datasetSha256,
      generatedAtUtc: bundle.generatedAtUtc,
      tableRowCounts: {
        dim_district: bundle.tables.dim_district.length,
        fact_district_economy: bundle.tables.fact_district_economy.length,
        fact_livestock_13: bundle.tables.fact_livestock_13.length,
        bridge_crosswalk: bundle.tables.bridge_crosswalk.length,
        dim_policy: bundle.tables.dim_policy.length,
      },
    };
  }
}

export const defaultJobManager = new AsyncJobManager();
