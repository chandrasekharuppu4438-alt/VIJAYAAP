# VIJAYAAP — Chapter 8 Non-Destructive Integration Architecture Blueprint

- **Document ID:** `VIJAYAAP-CH8-INT-007`
- **Status:** Architecture Specification Only — **NOT EXECUTED DURING CHAPTER 8**
- **Target Baseline (Frozen):** VIJAYAAP Chapters 1–5 Client Release (`src/`, `server.ts`, 12 original workspaces, Phases 1–19 engines, Firebase project `protean-cairn-24flp`, named Firestore DB `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`)
- **Isolated Candidate Package:** VIJAYAAP Chapter 7 Decision-Support Platform (`/ch7/`) backed by Chapter 6 Snapshot `v6.0.0` (`/ch6/data/`)

---

## 1. Integration Principle: Strict Additive Isolation

Per Chapters 5–8 governance rules, the accepted Chapters 1–5 client release remains **completely untouched** during Chapter 8. When the project owner grants formal approval for a future integration chapter (e.g., Chapter 9), Chapter 7 must be connected **additively** behind a feature flag and an authenticated API namespace so that:

- All 12 existing workspaces and Phases 1–19 analytical engines continue operating identically with zero schema breakage.
- Existing Firebase Authentication, Firestore security rules, and server-side Gemini proxy routes remain intact.
- Rollback to pure Chapters 1–5 behavior is achievable in seconds via a single environment toggle without code reversion or data migration.

---

## 2. Backend API Integration (`/server.ts` → `/api/ch7/*`)

### 2.1 Mounting Strategy
Chapter 7's Express router (`createCh7Router()` in `/ch7/api/ch7Router.ts`) is already modular and self-contained. In a future integration release, `server.ts` mounts it under a dedicated namespace:

```text
Existing Chapters 1–5 Routes:  /api/health, /api/gemini/*, /api/reports/*  (UNCHANGED)
New Additive Chapter 7 Mount:  /api/ch7/*  -->  [verifyFirebaseBearer] -> [ch7RateLimiter] -> createCh7Router()
```

### 2.2 Required API Endpoints (Already Implemented & Verified in `/ch7/api/ch7Router.ts`)
- `GET /api/ch7/health` — Readiness & bundle integrity metadata (`snapshotVersion: v6.0.0`, `districtCount: 26`).
- `GET /api/ch7/summary` — State KPIs, fiscal aggregates, livestock summary, GIS coverage counts.
- `GET /api/ch7/districts` & `GET /api/ch7/districts/:districtId` — Full 26-district intelligence profiles with 10-factor score breakdowns & evidence IDs.
- `GET /api/ch7/geo` — Dissolved 26-district EPSG:4326 GeoJSON + 679/688 mandal registry metadata.
- `GET /api/ch7/livestock` — Official 13-district 2019 Livestock Census (`33,968,690` total) + crosswalk disclosures.
- `POST /api/ch7/scenarios/simulate` — Deterministic multi-year compounding scenario engine (`t = 10` for 2034, `t = 23` for 2047).
- `POST /api/ch7/ai/run` — Grounded 7-workflow Agentic AI orchestrator using existing server-side `GEMINI_API_KEY`.
- `GET /api/ch7/ai/tasks` & `POST /api/ch7/ai/tasks/:taskId/decision` — Human-in-the-loop approval ledger (`APPROVED` / `REJECTED`).
- `GET /api/ch7/exports/:format` — Verified CSV, Markdown executive brief, and full JSON evidence package exports.

### 2.3 Security Middleware Alignment
- **Authentication:** Wrap `/api/ch7/*` (except optional internal `/api/ch7/health`) with the existing Firebase Admin ID-token Bearer verification middleware used by the production Express server.
- **Role-Based Access Control (RBAC):**
  - `Viewer` / `Analyst`: Read all intelligence endpoints, run scenario simulations, trigger AI research workflows, download exports.
  - `Admin` / `Approver`: All Analyst permissions plus `POST /api/ch7/ai/tasks/:taskId/decision` (finalizing `APPROVED` or `REJECTED` decisions).
- **Server-Side Secrets:** Reuse the existing server-side `GEMINI_API_KEY` environment variable. Never expose API keys to `VITE_*` variables or client bundles.
- **CORS & Payload Controls:** Retain `resolveCh7AllowedOrigins()` (`CH7_ALLOWED_ORIGINS` / `APP_URL`, excluding `localhost` when `NODE_ENV === 'production'`), `512 KB` JSON body limit (`413`), malformed JSON sanitization (`400`), and `180 req/min` rate limiting (`429`).

---

## 3. Frontend Integration Points (`/src/` ↔ `/ch7/web/`)

### 3.1 Non-Destructive UI Mounting
- Add a single feature-gated top-level navigation entry (e.g., **"26-District Decision Support (v2)"**) controlled by `VITE_ENABLE_CH7_WORKSPACE=true|false`.
- Lazy-load the Chapter 7 workspace shell via `React.lazy(() => import('../ch7/web/App'))` inside an Error Boundary so the existing 12 workspaces suffer **zero initial bundle size regression** and remain isolated from runtime exceptions.
- **Shared Stack Compatibility:** Both Chapters 1–5 and Chapter 7 use React 19, TypeScript, Tailwind CSS v4, Recharts, and Lucide icons. During Chapter 9 integration, align Vite versions (`vite` / `@tailwindcss/vite`) inside a unified lockfile or keep `/ch7/dist/` served as a dedicated static micro-frontend under `/v2/` with zero build-tool coupling.

### 3.2 Recommended Micro-Frontend vs. Monolith Option

| Integration Pattern | Isolation Level | Rollback Speed | Lockfile Complexity | Recommendation |
|---|---|---|---|---|
| **Option A: Dedicated Sub-Path Micro-Frontend (`/v2/` + `/api/ch7/*`)** | Maximum (separate build & `ch7/dist/`) | Instant (1 env flag) | Zero conflict with root Vite 6 | **Recommended for Phase 1 Go-Live** |
| **Option B: Direct `React.lazy` Module Import inside `src/`** | Medium (shared Vite build) | Fast (1 env flag + rebuild) | Requires unifying Vite 6 & Vite 8 deps | Recommended for Phase 2 Consolidation |

---

## 4. Shared Data Schemas & Canonical Geographic Standards

To prevent silent join mismatches between Chapters 1–5 legacy datasets and Chapters 6–7 official datasets, future integration must enforce these canonical identifiers:

| Entity | Canonical Key | Standard Format | Crosswalk & Governance Rule |
|---|---|---|---|
| **26 Current Districts (2022–2025 baseline)** | `districtId` + `lgdCode` | Kebab-case slug (e.g., `visakhapatnam`, `ntr`, `ysr-kadapa`) + 3-digit LGD integer (`502`–`755`) | Primary key for FY 2023–24 GDDP (`₹14,22,096 Cr`), investment scores, and dissolved GeoJSON |
| **Post-2025 Administrative Additions** | `lgdCode` (`790`, `791`) | Polavaram (`790`), Markapuram (`791`) | Tracked in administrative registry; excluded from FY 2023–24 GDDP totals to prevent double-counting |
| **13 Historical Districts (Pre-2022)** | `historicalDistrictId` | Explicit `districts13` namespace | Mandatory for 20th Livestock Census 2019 (`33,968,690` total); never silently apportioned to 26 districts |
| **Mandals (Dual-Vintage Reference)** | `mandalCode` + `vintage` | `679` (April 2022 Gazette) vs. `688` (Post-2025 Active LGD) | Vintage label mandatory on every query & UI badge; `670` open sub-district polygons explicitly flagged |
| **Villages** | `lgdVillageCode` | `17,954` tabular administrative records | `villageBoundaryGeometryAvailable: false` enforced across GIS layers to prevent fabricated polygons |

---

## 5. GIS Layer Compatibility

- **Coordinate Reference System:** Both Chapters 1–5 (Leaflet) and Chapters 6–7 (dissolved SVG/GeoJSON renderer) standardize on **WGS 84 (`EPSG:4326`)**.
- **Geometry Normalization:** Chapter 7 consumes the dissolved `26`-feature MultiPolygon GeoJSON (dissolved from `28` raw parts in `datta07_ap_26_districts.geojson`). This GeoJSON can be mounted directly as a Leaflet `L.geoJSON` layer inside the existing Chapters 1–5 GIS Intelligence workspace with zero reprojection.
- **No Fabricated Geometries:** Any district or village layer lacking authoritative boundary polygons must render tabular records + coverage disclaimers rather than synthetic circles or interpolated Voronoi cells.

---

## 6. Firebase & Firestore Architecture Implications

### 6.1 Preserved Infrastructure (Zero Destructive Changes)
- **Firebase Project:** `protean-cairn-24flp`
- **Named Firestore Database:** `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`
- **Existing Collections & Rules:** All existing Chapters 1–5 collections and `firestore.rules` remain completely unmodified.

### 6.2 Proposed Additive Firestore Collections (For Chapter 9 Durable State)
Currently, Chapter 7 stores AI task approval history in memory for stateless standalone execution. During Chapter 9 integration, replace the in-memory map with two additive Firestore collections:

1. **`ch7_ai_approvals/{taskId}`**
   - Fields: `taskId`, `workflowId`, `districtId`, `executionMode`, `antiFabricationPassed`, `groundedClaims`, `auditedClaims`, `approvalStatus` (`PENDING_HUMAN_REVIEW` | `APPROVED` | `REJECTED`), `reviewerUid`, `reviewerEmail`, `reviewerNotes`, `createdAt`, `decidedAt`.
   - Security Rule Invariants:
     - `read`: Authenticated VIJAYAAP users (`Analyst` or `Admin`).
     - `create`: Server-side Admin SDK (or verified `Analyst`/`Admin`) only with `approvalStatus == 'PENDING_HUMAN_REVIEW'`.
     - `update`: `Admin`/`Approver` role only; allowed **only once** when `resource.data.approvalStatus == 'PENDING_HUMAN_REVIEW'`; `APPROVED` strictly forbidden unless `resource.data.antiFabricationPassed == true`.
     - `delete`: Denied (`false`) to preserve an immutable audit trail.
2. **`ch7_saved_scenarios/{scenarioId}`**
   - Fields: `scenarioId`, `ownerUid`, `name`, `parameters`, `projected2034GddpCr`, `projected2047GddpCr`, `snapshotVersion` (`v6.0.0`), `createdAt`.
   - Security Rule Invariants: Owner-scoped create/read/delete; read-only sharing for `Admin` reviewers.

---

## 7. Deployment Environment Variables & Operational Dependencies

| Variable | Scope | Required in Production | Notes |
|---|---|---|---|
| `NODE_ENV` | Server | `production` | Automatically disables `localhost` CORS exemptions |
| `GEMINI_API_KEY` | Server only | Yes | Existing server-side secret; never prefixed with `VITE_` |
| `APP_URL` | Server | Yes | Primary production origin allowed by CORS |
| `CH7_ALLOWED_ORIGINS` | Server | Optional (comma-separated) | Additional approved production origins if hosted on multiple domains |
| `VITE_ENABLE_CH7_WORKSPACE` | Frontend build | Yes (`true` / `false`) | Instant kill-switch / phased rollout toggle |
| `CH7_AI_TIMEOUT_MS` | Server | Optional (default `60000`) | Hard timeout ceiling for Gemini Interactions API calls |

---

## 8. Phased Rollout & Instant Rollback Plan

1. **Stage 1 — Shadow Staging Deployment:** Deploy `server.ts` with `/api/ch7/*` mounted behind Firebase Auth and `VITE_ENABLE_CH7_WORKSPACE=false`. Verify Chapters 1–5 regression suite (`114/114` tests) + `/api/ch7/health`.
2. **Stage 2 — Admin/Analyst Pilot:** Enable `VITE_ENABLE_CH7_WORKSPACE=true` for Admin/Analyst accounts; deploy additive `firestore.rules` for `ch7_ai_approvals` and `ch7_saved_scenarios` after owner review; verify live Google Sign-In & role enforcement.
3. **Stage 3 — Full Controlled Production Activation:** Enable for all authorized client users after sign-off.
4. **Instant Rollback Procedure (RTO < 2 minutes):**
   - Set `VITE_ENABLE_CH7_WORKSPACE=false` (or unmount `/api/ch7` router flag `ENABLE_CH7_API=false`) and restart the server.
   - All Chapters 1–5 workspaces, Firestore collections, and historical backups continue operating without any data loss or schema rollback.
