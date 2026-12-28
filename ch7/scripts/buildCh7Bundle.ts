import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { createCh7ServiceContext } from '../api/ch7Router';
import { getDefaultScenarioConfig, runInvestmentScenarioModel } from '../engines/scenarioModellingEngine';

/**
 * Generates the verified deterministic Chapter 7 model-ready data bundle
 * (`ch7/data/ch7_prebuilt_bundle.json`) and SHA-256 manifest (`ch7/data/ch7_manifest.json`)
 * directly from the 13 SHA-256 verified Chapter 6 raw datasets and Chapter 7 engines.
 * Never modifies Chapters 1-5 or Chapter 6 raw files.
 */
async function main(): Promise<void> {
  const workspaceRoot = process.cwd();
  const ctx = createCh7ServiceContext(workspaceRoot);

  if (!ctx.store.allRawChecksumsValid) {
    throw new Error('Chapter 6 raw SHA-256 checksum verification failed; aborting Chapter 7 bundle generation.');
  }

  const targets = ctx.profiles.map((p) => ({
    districtId: p.districtId,
    districtName: p.districtName,
    base2023_24GddpCr: p.gddp2023_24Cr.value ?? 0,
    region: p.region,
  }));

  const defaultScenarios = {
    conservative: runInvestmentScenarioModel(getDefaultScenarioConfig('Conservative'), targets),
    baseline: runInvestmentScenarioModel(getDefaultScenarioConfig('Baseline'), targets),
    optimistic: runInvestmentScenarioModel(getDefaultScenarioConfig('Optimistic'), targets),
  };

  // Pre-run one deterministic audit sample for the AI workbench initial state (still requires human approval)
  const initialAiTask = await ctx.orchestrator.executeWorkflowTask({
    workflowFunction: 'policy_executive_report',
    query: 'Provide an executive synthesis of Andhra Pradesh 26-district GDDP, fiscal headroom, and Vision 2047 baseline.',
    useLiveModel: false,
  });

  const bundle = {
    generatedAt: new Date().toISOString(),
    release: 'VIJAYAAP-Chapter-7-Enhancement-1.0',
    snapshotVersion: ctx.store.manifest.snapshotVersion,
    allRawChecksumsValid: ctx.store.allRawChecksumsValid,
    rawChecksumAudit: ctx.store.rawChecksumAudit,
    overallQualityScore: ctx.store.manifest.overallQualityScore,
    qualityScorecards: ctx.store.qualityScorecards,
    moduleBindings: ctx.store.moduleBindings,
    sectoralDomains10: ctx.store.sectoralDomains10,
    economicComparison2023_24: ctx.store.advancedIntelligence.economicComparison2023_24,
    stateVerified2024_25Fae:
      ctx.store.advancedIntelligence.sectoralSpecialization.stateVerified2024_25Fae,
    fiscalSustainability: ctx.store.advancedIntelligence.fiscalSustainability,
    stateFiscalHeadline: ctx.store.stateFiscalHeadline,
    stateRevenueHeads: ctx.store.stateRevenueHeads,
    stateSectoralAllocations: ctx.store.stateSectoralAllocations,
    vision2047StateScenarios:
      ctx.store.advancedIntelligence.forecastScenarios2031AndVision2047.stateVision2047Scenarios,
    profiles: ctx.profiles,
    prioritization: ctx.prioritization,
    livestock: ctx.livestock,
    gis: ctx.gis,
    defaultScenarios,
    initialAiTasks: [initialAiTask],
  };

  const outDir = path.resolve(workspaceRoot, 'ch7/data');
  fs.mkdirSync(outDir, { recursive: true });

  const bundlePath = path.join(outDir, 'ch7_prebuilt_bundle.json');
  const bundleJson = JSON.stringify(bundle);
  fs.writeFileSync(bundlePath, bundleJson, 'utf8');

  const sha256 = crypto.createHash('sha256').update(bundleJson).digest('hex');
  const manifestOut = {
    release: 'VIJAYAAP-Chapter-7-Enhancement-1.0',
    generatedAt: bundle.generatedAt,
    sourceCh6Snapshot: ctx.store.manifest.snapshotVersion,
    allCh6RawChecksumsValid: ctx.store.allRawChecksumsValid,
    bundleRelativePath: 'ch7/data/ch7_prebuilt_bundle.json',
    bundleBytes: Buffer.byteLength(bundleJson, 'utf8'),
    bundleSha256: sha256,
    districtsCovered: ctx.profiles.length,
    districtSectorMatrixCells: ctx.prioritization.districtSectorMatrix.length,
    priorityCorridorsCount: ctx.prioritization.priorityCorridors.length,
    moduleBindingsCount: ctx.store.moduleBindings.length,
  };

  fs.writeFileSync(
    path.join(outDir, 'ch7_manifest.json'),
    JSON.stringify(manifestOut, null, 2),
    'utf8'
  );

  console.log(
    `[VIJAYAAP Ch7] Built verified bundle (${manifestOut.bundleBytes} bytes, SHA-256 ${sha256.slice(0, 16)}...) covering ${manifestOut.districtsCovered} districts and ${manifestOut.districtSectorMatrixCells} matrix cells.`
  );
}

main().catch((err) => {
  console.error('[VIJAYAAP Ch7] Bundle build failed:', err);
  process.exit(1);
});
