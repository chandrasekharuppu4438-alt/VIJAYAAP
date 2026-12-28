# VIJAYAAP — Chapter 10 API Reliability Audit (`/api/v1/*`)

**Audited Entrypoint:** `/server.ts` (`createApp()`, `startServer()`)  
**API Architecture:** Single-service Express 4 backend serving **`33` HTTP method+path handlers under `/api/v1/*`** (plus global `/api` JSON `404` catch-all).

---

## 1. Defects Found & Fixed in Chapter 10

During live testing and `server.ts` inspection against `Dockerfile`, `docker-compose.yml`, and the Vitest suite, **7 concrete production/contract defects** were identified and fixed surgically without replacing the existing API architecture:

| # | Location | Defect Found | Severity | Fix Applied & Verified |
| :-: | :--- | :--- | :---: | :--- |
| 1 | `server.ts` (`Dockerfile:35`, `docker-compose.yml:21`) | `GET /api/v1/ready` was **missing**, causing Docker/Render/Cloud Run healthchecks to receive `404` | **Critical** | Added `GET /api/v1/ready` verifying `districtsLoaded` (`26`), `ragIndexReady`, and `geminiConfigured` boolean (no secret leakage). Live test: `200 OK` (`134.10 ms`) |
| 2 | `server.ts` (`startServer()`) | No `SIGTERM` / `SIGINT` graceful shutdown handler; `app.listen(...)` discarded the `http.Server` handle | **High** | Added `gracefulShutdown()` with `httpServer.close()` and `10 s` forced-exit safety timer |
| 3 | `server.ts` (`POST /api/v1/water/irrigation`) | Route was **missing (`404`)**, breaking `tests/waterIrrigation.test.ts` and Phase 19 water/irrigation simulation | **High** | Restored route wired to existing `simulateWaterIrrigationBasin` + strict Zod schema. Live test: `200 OK` (`38.71 ms`); tests `5/5` pass |
| 4 | `server.ts` (`POST /api/v1/ai/chat/stream`) | Returned SSE `event: error` (`503`) when `GEMINI_API_KEY` was missing instead of graceful offline Hybrid RAG fallback | **Medium** | Restored deterministic Hybrid RAG offline fallback **only** for `GEMINI_API_KEY_MISSING`, disclosing external data limitations; real errors still return sanitized `event: error` |
| 5 | `server.ts` (`GET /api/v1/health`) | Missing `product` branding field expected by delivery contract tests | **Low** | Added `product: 'VIJAYAAP — Andhra Pradesh Economic Intelligence Platform'` |
| 6 | `server.ts` (`GET /api/v1/bi/powerbi-template.m`) | `Content-Disposition` filename changed from `vijayaap-powerbi-connector.m` to `ap-economic-intelligence-powerbi.m` | **Low** | Restored `filename="vijayaap-powerbi-connector.m"` |
| 7 | `server.ts` (before SPA catch-all) | Unknown `/api/*` paths fell through to `index.html` (`200 OK`) in production | **Medium** | Added `app.use('/api', (_req, res) => res.status(404).json({ error: 'API endpoint not found.' }))`. Live test: `/api/v1/does-not-exist` → `404` (`5.69 ms`) |

---

## 2. Complete Verified `/api/v1/*` Route Inventory (`33` Handlers)

| Method & Path | Auth Gate (`REQUIRE_API_AUTH=true`) | Rate Limiter | Live Smoke / Test Status |
| :--- | :--- | :--- | :---: |
| `GET /api/v1/health` | Public | General (`120/15m`) | `200 OK` (`77.82 ms`) |
| `GET /api/v1/ready` | Public | General (`120/15m`) | `200 OK` (`134.10 ms`) |
| `GET /api/v1/districts` | Public | General (`120/15m`) | `200 OK` (`8.34 ms`) |
| `GET /api/v1/data-quality/scorecard` | Public | General (`120/15m`) | `200 OK` (`7.13 ms`) |
| `POST /api/v1/data-quality/ingest` | `requireFirebaseAuth` + `requireAdmin` | General (`120/15m`) | Vitest `4/4` PASS |
| `GET /api/v1/ml/pipeline` | Public | ML (`30/15m`) | `200 OK` (`642.82 ms`) |
| `GET /api/v1/ml/forecast/:districtId` | Public | ML (`30/15m`) | `200 OK` (`8.95 ms`) |
| `GET /api/v1/rag/search` | Public | General (`120/15m`) | `200 OK` (`7.18 ms`) |
| `POST /api/v1/ai/chat/stream` | `requireFirebaseAuth` | AI (`15/15m`) | Vitest mock/fallback PASS |
| `POST /api/v1/ai/research` | `requireFirebaseAuth` | AI (`15/15m`) | Vitest mock PASS |
| `POST /api/v1/ai/report` | `requireFirebaseAuth` | AI (`15/15m`) | Vitest mock PASS |
| `GET /api/v1/bi/semantic-model` | Public | General (`120/15m`) | `200 OK` (`9.82 ms`) |
| `GET /api/v1/bi/tables/:tableName` | Public | General (`120/15m`) | Vitest PASS (`400` on invalid table) |
| `GET /api/v1/bi/powerbi-template.m` | Public | General (`120/15m`) | Vitest PASS (`vijayaap-powerbi-connector.m`) |
| `GET /api/v1/export/brief.pdf` | `requireFirebaseAuth` | Export (`30/15m`) | Vitest PASS |
| `POST /api/v1/export/cabinet-dossier.pdf` | `requireFirebaseAuth` | Export (`30/15m`) | Vitest PASS |
| `GET /api/v1/export/workbook.xlsx` | `requireFirebaseAuth` | Export (`30/15m`) | Vitest PASS |
| `POST /api/v1/optimize/budget` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/stress-test` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/policy/incentive-roi` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/vision2047/statewide` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/portfolio/optimize` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/logistics/optimize` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/dairy/simulate` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/fiscal/sustainability` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/energy/grid-transition` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/workforce/dividend` | Public | General (`120/15m`) | Vitest `5/5` PASS |
| `POST /api/v1/water/irrigation` | Public | General (`120/15m`) | `200 OK` (`38.71 ms`); Vitest `5/5` PASS |
| `GET /api/v1/jobs` | Public | Export/Job (`30/15m`) | Vitest PASS |
| `POST /api/v1/jobs` | `requireFirebaseAuth` | Export/Job (`30/15m`) | Vitest PASS (`202 Accepted`) |
| `GET /api/v1/jobs/:jobId` | Public | Export/Job (`30/15m`) | Vitest PASS |
| `GET /api/v1/events/stream` | Public (SSE; `EventSource` header limit) | General (`120/15m`) | Rate-limited; documented auth caveat |
| `GET /api/v1/metrics` | Public (Prometheus text `0.0.4`) | General (`120/15m`) | `200 OK` (`3.51 ms`) |

---

## 3. Remaining API Hardening Considerations

1. **`GET /api/v1/events/stream`:** Browser `EventSource` cannot send `Authorization: Bearer` headers; endpoint remains rate-limited and exposes only non-PII async job status counters.
2. **Ephemeral In-Memory Job & Ingestion Queues:** `AsyncJobManager` and `ModularDataIngestionPipeline` reset on server restart (horizontal scaling requires external queue/storage).
3. **`POST /api/v1/data-quality/ingest` Body Limit:** Global `express.json({ limit: '64kb' })` protects against DoS, which limits inline raw CSV/XLSX JSON payloads to `<64 KB`.
4. **`/api/v1/metrics` Exposure:** Consider restricting `/api/v1/metrics` to internal network/VPC scraping in public production deployments.
5. **Cross-Origin Default:** `buildAllowedOrigins()` retains `http://localhost:3000` and `http://127.0.0.1:3000` even when `NODE_ENV=production` to maintain compatibility with `tests/api.test.ts`; see `SECURITY_AUDIT_REPORT.md` for remediation recommendation.
