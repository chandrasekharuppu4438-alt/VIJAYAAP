# Phase 4 — Security Remediation Report (`SEC-01` & `SEC-02`)

**Branch:** `phase-3/gis-intelligence`  
**Modified Source File:** [`server.ts`](../../server.ts)  
**Regression Test Suite:** [`tests/phase4SecurityRemediation.test.ts`](../../tests/phase4SecurityRemediation.test.ts)

---

## 1. `SEC-01`: Authentication Policy for the 10 Compute POST Routes

Inspection confirmed that all 10 routes are pure server-side compute endpoints (none persist to Firestore, and frontend workspaces currently execute the underlying TypeScript engines locally). To prevent unauthenticated compute abuse in production while preserving existing unit-test ergonomics (`requireAuth` defaults to `false` in non-production unless configured), all 10 routes now enforce `requireFirebaseAuth` and `mlRouteLimiter` (30 requests / 15 minutes):

| # | Route | Operation Type | Middleware Applied | Unauthenticated / Invalid Token |
| :---: | :--- | :--- | :--- | :---: |
| 1 | `POST /api/v1/optimize/budget` | Compute (KKT Optimization) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 2 | `POST /api/v1/stress-test` | Compute (Macro Stress Test) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 3 | `POST /api/v1/policy/incentive-roi` | Compute (Policy ROI) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 4 | `POST /api/v1/vision2047/statewide` | Compute (2047 Simulation) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 5 | `POST /api/v1/portfolio/optimize` | Compute (Markowitz/CVaR) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 6 | `POST /api/v1/logistics/optimize` | Compute (Freight Gravity) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 7 | `POST /api/v1/dairy/simulate` | Compute (Dairy Value Chain) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 8 | `POST /api/v1/fiscal/sustainability` | Compute (Fiscal Model) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 9 | `POST /api/v1/energy/grid-transition` | Compute (Energy Grid) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |
| 10 | `POST /api/v1/workforce/dividend` | Compute (Workforce Dividend) | `requireFirebaseAuth`, `mlRouteLimiter`, Zod | `401` |

---

## 2. `SEC-02`: Middleware Execution Order & Request Body Size Limits

- **Before:** A single global `express.json({ limit: '64kb' })` ran before all routes, blocking valid > 64 KB payloads intended for `/api/v1/gis/ingest` and `/api/v1/data-quality/ingest` (`MAX_GIS_INGEST_BYTES = 2 MB`, `MAX_INGEST_BYTES = 2 MB`).
- **After:**
  1. `standardJsonParser = express.json({ limit: '64kb' })` applies to **all** standard API routes.
  2. `ingestionJsonParser = express.json({ limit: '3mb' })` executes **only** on `POST /api/v1/gis/ingest` and `POST /api/v1/data-quality/ingest` (to accommodate JSON/base64 envelopes around 2 MB payloads).
  3. Inside both ingestion handlers, `requireFirebaseAuth` (`401`), `requireAdmin` (`403`), filename/path-traversal checks, ZIP-bomb guards, and `2 MB` decoded payload limits remain enforced.
  4. Global `413` error handler returns `{ error: 'Request payload exceeds the allowed size limit.' }` without stack traces.

---

## 3. Remaining Security Limitations
- Offline sandbox prevents live `npm audit` against the npm registry; run `npm audit` in an online environment prior to production release.
- Browser E2E authentication flows (Google Sign-In popup + token refresh) remain verified via unit/integration mocks rather than a headless browser runner.
