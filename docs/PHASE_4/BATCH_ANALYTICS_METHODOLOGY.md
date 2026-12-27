# Batch Analytics Methodology

- **Bounded Batch Engine (`runBoundedBiBatch`):** Caps batch size at `MAX_BI_BATCH_ITEMS = 50` and isolates invalid district identifiers into `failedCount` / `status: 'error'` rows rather than failing the entire batch.
- **Server Async Compute (`src/jobs/jobManager.ts`):** Existing authenticated SSE job queue (`monte-carlo-batch`, `ml-retrain`, `bi-refresh`) preserved.
