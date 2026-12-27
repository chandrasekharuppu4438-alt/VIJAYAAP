# API Endpoint Authorization Matrix

| Endpoint Group | Routes | Classification | Rate Limiter |
| :--- | :--- | :---: | :--- |
| Health & Reference Metadata | `GET /api/v1/health`, `/districts`, `/data-quality/scorecard`, `/ml/pipeline`, `/ml/forecast/:districtId`, `/rag/search`, `/bi/semantic-model`, `/bi/tables/:tableName`, `/bi/powerbi-template.m` | **Public** (Read-only analytical baseline) | `generalApiLimiter` / `mlRouteLimiter` |
| GIS Metadata & Quality Read | `GET /api/v1/gis/overview`, `/layers`, `/layers/:id`, `/administrative-units`, `/sources`, `/quality/overview`, `/quality/layers/:id`, `/quality/history` | **Public** (Read-only metadata) | `mlRouteLimiter` (30/15m) |
| Monitoring & SSE Stream | `GET /api/v1/metrics`, `/jobs`, `/jobs/:jobId`, `/events/stream` | **Public** (Bounded: `MAX_SSE_SUBSCRIBERS = 50`) | `generalApiLimiter` / `exportAndJobLimiter` |
| AI / Gemini Routes | `POST /api/v1/ai/chat/stream`, `/research`, `/report` | **Authenticated** (`requireFirebaseAuth`, verified email) | `aiRouteLimiter` (15/15m) |
| GIS Compute & Validation | `POST /api/v1/gis/validate-geometry`, `/spatial-statistics`, `/accessibility` | **Authenticated** (`requireFirebaseAuth`) | `mlRouteLimiter` (30/15m) |
| 10 Compute POST Routes | `POST /api/v1/optimize/budget`, `/stress-test`, `/policy/incentive-roi`, `/vision2047/statewide`, `/portfolio/optimize`, `/logistics/optimize`, `/dairy/simulate`, `/fiscal/sustainability`, `/energy/grid-transition`, `/workforce/dividend` | **Authenticated** (`requireFirebaseAuth`) | `mlRouteLimiter` (30/15m) |
| Exports & Async Job Enqueue | `GET /api/v1/export/brief.pdf`, `/workbook.xlsx`, `POST /api/v1/export/cabinet-dossier.pdf`, `POST /api/v1/jobs` | **Authenticated** (`requireFirebaseAuth`) | `exportAndJobLimiter` (30/15m) |
| Ingestion & Quality Assessment | `POST /api/v1/data-quality/ingest`, `POST /api/v1/gis/ingest`, `POST /api/v1/gis/quality/assess` | **Admin** (`requireFirebaseAuth` + `requireAdmin`) | `mlRouteLimiter` / `generalApiLimiter` |
