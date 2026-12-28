# VIJAYAAP — API & Integration Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**API Base Path:** `/api/v1`  
**Server Runtime:** Express 4 on Node.js 22 (`server.ts`, Port 3000)  
**Target Delivery Date:** 28 December 2026

---

## 1. API Design & Safeguards

All VIJAYAAP backend routes are mounted under `/api/v1` with the following default controls:

- **Input Validation:** Strict Zod schema validation on query parameters and JSON request bodies.
- **Payload Cap:** `express.json({ limit: '64kb' })` prevents oversized request bodies.
- **CORS Allowlist:** Same-origin requests are allowed; cross-origin requests require an explicit origin listed in `CORS_ALLOWED_ORIGINS` (or `APP_URL`).
- **Rate Limits (15-minute sliding window, draft-7 standard headers):**
  - General `/api/v1/*`: `120` requests / 15 min
  - AI Routes `/api/v1/ai/*`: `15` requests / 15 min
  - ML Compute `/api/v1/ml/*`: `30` requests / 15 min
  - Exports & Async Jobs `/api/v1/export/*`, `/api/v1/jobs/*`: `30` requests / 15 min
- **Error Handling:** Sanitized JSON errors (`400` validation, `404` unknown resource, `429` rate limit, `500` generic internal error without stack traces).

---

## 2. Health, Readiness & Observability Endpoints

| Method | Endpoint | Purpose | Key Response Fields |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Liveness probe | `status: "ok"`, `product`, `service`, `districtsCount: 26`, `timestamp` |
| `GET` | `/api/v1/ready` | Readiness probe (used by Docker `HEALTHCHECK` & Cloud Run) | `ready` (`200` / `503`), `checks.districtsLoaded`, `checks.ragIndexReady`, `checks.firebaseConfigPresent`, `checks.geminiConfigured` (booleans only; zero secrets), `uptimeSeconds` |
| `GET` | `/api/v1/metrics` | Prometheus metrics (`text/plain; version=0.0.4`) | Process CPU/memory, HTTP request counts, 5xx count, active SSE clients, async job totals |

---

## 3. Core Economic, ML & Hybrid RAG Endpoints

| Method | Endpoint | Query / Body Parameters | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/districts` | None | Computed analytical profiles for all 26 Andhra Pradesh districts (DEI scores, growth rates, sector shares, ranks, risk scores). |
| `GET` | `/api/v1/ml/pipeline` | `?k=3..6&folds=3..5&seed=1..99999` | Executes the pure-TypeScript Phase 4 ML pipeline: Stratified K-Fold Random Forest & Softmax GBDT, exact Jacobi PCA + K-Means++, 48-permutation Game-Theoretic SHAP, Isolation Forest anomalies, and 2-Layer Spatial GCN vs Non-Spatial MLP benchmark. |
| `GET` | `/api/v1/ml/forecast/:districtId` | `:districtId` slug, `?horizon=3..10` | Holt Damped-Trend ETS walk-forward cross-validation and multi-year GDDP/PCI forecast with prediction intervals. |
| `GET` | `/api/v1/rag/search` | `?q=<query>&sourceType=all\|district\|policy\|livestock\|crosswalk&topK=1..10` | Hybrid BM25 + Dense Semantic Reciprocal Rank Fusion (RRF) search over the AP economic, policy, livestock, and crosswalk corpus. |

---

## 4. AI Research & Grounded Report Endpoints

All Gemini API calls execute exclusively on the server using `process.env.GEMINI_API_KEY` (never exposed to the client bundle).

| Method | Endpoint | Request Body | Behavior & Offline Fallback |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/ai/chat/stream` | `{ messages: [{ role, content }], selectedDistrictId?, language?: "en"\|"te-en" }` | Multi-turn SSE stream (`text/event-stream`) using deterministic tool calls + Hybrid RAG + post-generation citation/numeric grounding audit. When `GEMINI_API_KEY` is unconfigured, returns a structured deterministic Hybrid RAG SSE synthesis instead of failing with an unhandled 500 error. |
| `POST` | `/api/v1/ai/research` | `{ query, selectedDistrictId?, language?: "en"\|"te-en" }` | Single-turn grounded policy & district economic research synthesis with verified citation badges. |
| `POST` | `/api/v1/ai/report` | `{ reportType, districtId?, region? }` | Structured executive Markdown report across 4 allowlisted report types (`district_brief`, `regional_comparison`, `investment_memo`, `policy_impact`). |

---

## 5. Power BI Semantic Layer & Enterprise Exports

| Method | Endpoint | Parameters | Output |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/bi/semantic-model` | None | Complete 5-table Power BI Star Schema JSON (`product: "VIJAYAAP — Andhra Pradesh Economic Intelligence Platform"`), DAX measures, relationships, and SHA-256 checksum. |
| `GET` | `/api/v1/bi/tables/:tableName` | `:tableName` allowlist (`dim_district`, `fact_district_economy`, `dim_policy`, `fact_livestock_13`, `bridge_crosswalk_13_26`), `?format=json\|csv` | Star schema table feed. CSV responses escape formula-injection prefixes (`=`, `+`, `-`, `@`, tab, CR). |
| `GET` | `/api/v1/bi/powerbi-template.m` | None | Downloadable Power Query M + DAX script (`vijayaap-powerbi-semantic-model.m`). |
| `GET` | `/api/v1/export/brief.pdf` | `?districtId=<slug>` | Formatted `PDFKit` District Executive Brief (`vijayaap-district-brief-<slug>.pdf`) with SHA-256 verification header and external limitations disclosure. |
| `POST` | `/api/v1/export/cabinet-dossier.pdf` | `{ scenarioPreset?, shockPreset?, budgetCrores? }` | 4-page formatted `PDFKit` Cabinet Economic Dossier (`vijayaap-cabinet-dossier-<preset>-<shock>.pdf`) integrating Vision 2047, Capex Optimizer, and Shock Stress Test results. |
| `GET` | `/api/v1/export/workbook.xlsx` | `?region=All\|North Andhra\|Coastal Andhra\|Rayalaseema` | Styled 5-sheet `ExcelJS` Workbook (`vijayaap-economic-intelligence-<region>.xlsx`) with Executive Summary, 26-District Matrix, 13-District Livestock Census, 13-to-26 Crosswalk, and Methodology & External Limitations sheets. |

### Connecting Power BI Desktop to VIJAYAAP
1. Download the generated Power Query script from `/api/v1/bi/powerbi-template.m` (or from the **BI & Exports** workspace).
2. In Power BI Desktop, open **Transform Data → Advanced Editor** and paste the M script, setting `BaseUrl` to your deployed VIJAYAAP server URL.
3. Load the 5 Star Schema tables and apply the bundled DAX measures (`Total GDDP`, `Weighted DEI`, `GDDP Concentration HHI`, `CAGR 2019–2025`).

---

## 6. Strategic Simulation & Policy Optimization Endpoints (Phases 8–19)

All simulation engines are deterministic, pure-TypeScript analytical models validated by Zod and covered by Vitest unit/integration tests:

| Method | Endpoint | Studio / Phase | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/optimize/budget` | Phase 8 · Capex Optimizer | Marginal-return multi-district capital budget allocation under equity and regional constraints. |
| `POST` | `/api/v1/stress-test` | Phase 9 · Shock Stress Tester | Macroeconomic & climate shock simulation (cyclone, drought, port disruption, IT slowdown) with recovery curves. |
| `POST` | `/api/v1/policy/incentive-roi` | Phase 11 · Policy Incentive ROI | Net fiscal payback, capex leverage, and employment multiplier evaluation for AP industrial incentives. |
| `POST` | `/api/v1/vision2047/statewide` | Phase 12 · Vision 2047 Engine | Statewide 26-district GDDP & Per Capita Income trajectory modeling toward Swarna Andhra 2047 ($2.4T target). |
| `POST` | `/api/v1/portfolio/optimize` | Phase 13 · Investment Portfolio | Multi-sector risk-return efficient frontier optimization across AP districts. |
| `POST` | `/api/v1/logistics/optimize` | Phase 14 · Logistics & Ports | Port-to-hinterland freight routing and multimodal corridor congestion modeling across AP ports and industrial nodes. |
| `POST` | `/api/v1/dairy/simulate` | Phase 15 · Livestock & Dairy | Dairy productivity, cold-chain investment, and rural household income simulation (anchored to 13-district census baselines). |
| `POST` | `/api/v1/fiscal/sustainability` | Phase 16 · Fiscal Sustainability | State-level FRBM debt-to-GSDP, revenue deficit, and capex multiplier sustainability trajectories *(note: district-level fiscal actuals remain pending official ingestion)*. |
| `POST` | `/api/v1/energy/grid-transition` | Phase 17 · Energy & Renewables | Solar, wind, pumped hydro storage, and green hydrogen capacity expansion & decarbonization trajectory. |
| `POST` | `/api/v1/workforce/dividend` | Phase 18 · Workforce & Skills | Demographic dividend, skilling intervention ROI, and high-value sector labor absorption modeling. |
| `POST` | `/api/v1/water/irrigation` | Phase 19 · Water & Irrigation | Polavaram/river-basin reservoir allocation, micro-irrigation efficiency, and drought resilience modeling. |

---

## 7. Async Compute Jobs & Real-Time SSE Broadcast

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/v1/jobs` | Lists active and completed server-authoritative compute jobs. |
| `POST` | `/api/v1/jobs` | Enqueues a new background job (`type`: `monte-carlo-batch`, `ml-retrain`, or `bi-refresh`). |
| `GET` | `/api/v1/jobs/:jobId` | Polls job status (`queued`, `running`, `completed`, `failed`), percentage progress, and structured output. |
| `GET` | `/api/v1/events/stream` | Long-lived Server-Sent Events stream broadcasting live job snapshots and progress events to connected clients. |

---

## 8. Firebase Firestore Integration & Collections

VIJAYAAP persists user-scoped scenarios, risk reviews, dataset manifests, and admin-verified district overrides in **Cloud Firestore** (`firebase-applet-config.json`), governed by strict `firestore.rules` (Zero PostgreSQL):

| Collection Path | Read Access | Write Access | Purpose |
| :--- | :--- | :--- | :--- |
| `/userProfiles/{uid}` | Owner or Admin | Verified Owner (non-privileged metadata) or Admin | Analyst/researcher/admin profile metadata |
| `/admins/{uid}` | Owner or Admin | Admin only (`update` disabled) | Admin RBAC membership registry |
| `/scenarios/{scenarioId}` | Owner or Admin | Verified Owner / Admin | Saved Digital Twin 2047 scenario snapshots |
| `/riskReviews/{reviewId}` | Owner or Admin | Verified Owner (non-terminal) / Admin | District risk review audit trail |
| `/datasetUploads/{uploadId}` | Owner or Admin | Verified Owner (`pending_review`) / Admin approval | Official dataset SHA-256 provenance manifests |
| `/districtOverrides/{districtId}` | Verified users (published) or Admin | Admin only | Admin-verified official district metric overrides |

> **Authentication Validation Note:** Live Google Sign-In and Firestore RBAC rules enforcement against the live Firebase project remain **DEFERRED — OWNER VALIDATION REQUIRED** on the owner's staging/production domain.
