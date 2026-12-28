# VIJAYAAP — Chapter 9 Backend & Security Report

**Unified Server:** `/ch9/server/unifiedServer.ts`  
**v2 Router:** `/ch9/server/v2Router.ts`  
**Auth Adapter:** `/ch9/server/authAdapter.ts`  
**Preserved v1 Backend:** `/server.ts` (30 unmodified `/api/v1/*` endpoints)

---

## 1. Unified API Surface Inventory

The unified Express server preserves all **30** existing Chapters 1–5 endpoints under `/api/v1/*` and introduces **14** versioned enterprise endpoints under `/api/v2/*` with zero route overlap:

| Method & Route | Access Level | Validation & Epistemic Class | Purpose |
| :--- | :--- | :--- | :--- |
| `GET /api/v2/health` | Public (read-only) | Live SHA-256 check (`13/13` raw datasets) | Service readiness, snapshot `v6.0.0` integrity, contract version |
| `GET /api/v2/provenance` | Public (read-only) | Manifest `v6.0.0` metadata | Full SHA-256 checksum & source-agency manifest |
| `GET /api/v2/overview` | Public (read-only) | `OFFICIAL_OBSERVATION` + `DERIVED_CALCULATION` | Unified state summary (`₹14,22,096 Cr` FY 2023–24 GDDP, 26 districts, 679 mandals) |
| `GET /api/v2/districts` | Public (read-only) | Separated official & baseline fields | All 26 `UnifiedDistrictRecord` objects |
| `GET /api/v2/districts/:districtId` | Public (read-only) | Strict slug allowlist (`404` on unknown) | Single-district official + calibrated + GIS + unavailability record |
| `GET /api/v2/investment/matrix` | Public (read-only) | `DERIVED_CALCULATION` + `MODEL_ESTIMATE` | 26-district investment prioritization ranking |
| `GET /api/v2/scenarios/presets` | Public (read-only) | `ILLUSTRATIVE_ASSUMPTION` | Validated policy simulation presets |
| `POST /api/v2/scenarios/simulate` | Public (rate-limited) | Strict Zod bounds (`investmentCr`, `horizonYears`, `sector`) | Conditional economic impact simulation |
| `GET /api/v2/livestock` | Public (read-only) | `OFFICIAL_OBSERVATION` + `UNAVAILABLE_OFFICIAL_DATA` | 20th Livestock Census (13 districts, `33,968,690`) + explicit 26-district gap |
| `GET /api/v2/fiscal` | Public (read-only) | `OFFICIAL_OBSERVATION` + `UNAVAILABLE_OFFICIAL_DATA` | State AP Budget/RBI fiscal headline + explicit district CFMS gap |
| `GET /api/v2/gis` | Public (read-only) | `OFFICIAL_OBSERVATION` (`EPSG:4326`) | 26-district spatial intelligence & 679 Gazette mandal coverage |
| `GET /api/v2/gis/geojson/26-districts` | Public (read-only) | 26-feature GeoJSON (`EPSG:4326 (WGS84)`) | Spatial layer for unified Leaflet views |
| `GET /api/v2/ai/tasks` | **Authenticated (`analyst` or `admin`)** | Verified Firebase RS256 ID token | Lists citation-audited Agentic AI research tasks |
| `POST /api/v2/ai/tasks` | **Authenticated (`analyst` or `admin`)** | Firebase RS256 + Zod + Pre-orchestrator prompt-injection guard + AI rate limiter (`25/15min`) | Executes one of 7 audited AI research workflows |
| `POST /api/v2/ai/tasks/:taskId/decision` | **Admin Only (`admin`)** | Firebase RS256 + Zod + `409` grounding & immutability lock | Approves/rejects completed AI outputs with permanent audit trail |
| `GET /api/v2/admin/governance` | **Admin Only (`admin`)** | Firebase RS256 + Admin role enforcement | Returns governance audit trail & policy telemetry |
| `GET /api/v2/export/:format` | Public (rate-limited) | Allowlist `csv \| markdown \| json` (`400` otherwise) | Downloads provenance-stamped unified datasets |

*(Note: `GET` and `POST` on `/api/v2/ai/tasks` share one route path, making 14 distinct path patterns / 15 HTTP method+path handlers under `/api/v2/*`.)*

---

## 2. Authentication, RBAC & Cryptographic Token Verification

`/ch9/server/authAdapter.ts` implements real server-side Firebase Authentication verification without requiring private service-account keys on disk:

1. **Cryptographic RS256 Verification:** Fetches and caches Google's official X.509 signing certificates for Firebase Authentication (`https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com`) respecting `Cache-Control` TTL, and verifies JWT signatures with Node 22 `crypto.createVerify('RSA-SHA256')`.
2. **Strict Claim Checks:** Rejects tokens failing `aud === 'protean-cairn-24flp'`, `iss === 'https://securetoken.google.com/protean-cairn-24flp'`, non-empty `sub`, valid `exp`/`iat`, or `email_verified === true` (returns `403` for unverified emails; `401` for missing, expired, malformed, or forged tokens).
3. **Role-Based Access Control Matrix:**
   - **Anonymous / Missing Token:** Permitted only on read-only public analytical endpoints; blocked with `401` on all AI execution, AI task listing, approval, and admin governance endpoints.
   - **Forged / Tampered Bearer Token:** Rejected with `401` across all protected routes.
   - **Verified `analyst`:** Permitted `GET /api/v2/ai/tasks` and `POST /api/v2/ai/tasks` (`201 Created`); blocked with `403 Forbidden` on `POST /api/v2/ai/tasks/:taskId/decision` and `GET /api/v2/admin/governance`.
   - **Verified `admin`** (configured owner email `chandrasekharuppu4438@gmail.com` or Firebase `admin` custom claim): Full access to AI task execution, human-in-the-loop approval/rejection (`200 OK`), and governance audit inspection.

---

## 3. Defense-in-Depth Hardening & Verified Security Controls

| Control Area | Implementation | Verified Behavior (`chapter9.unified.test.ts`) |
| :--- | :--- | :--- |
| **Production CORS** | `resolveUnifiedAllowedOrigins()` excludes `localhost` whenever `NODE_ENV === 'production'`, permitting only `CH9_ALLOWED_ORIGINS` / `APP_URL` | Verified: `localhost` omitted in production; untrusted origins receive no `Access-Control-Allow-Origin` |
| **HTTP Security Headers** | `helmet()` middleware + `app.disable('x-powered-by')` | Verified: `x-content-type-options: nosniff`, `x-frame-options`, and absent `x-powered-by` |
| **Request Size & Syntax Caps** | `express.json({ limit: '64kb' })` + custom JSON error handler | Verified: `>64 KB` returns `413 Payload Too Large`; malformed JSON returns sanitized `400 Bad Request` |
| **Rate Limiting** | Sliding window limiters: `180 req / 15 min` on `/api/v2/*`, `25 req / 15 min` on `/api/v2/ai/*` | Verified: Exceeding threshold returns `429 Too Many Requests` |
| **Pre-Model Prompt-Injection Guard** | `detectPromptInjection()` inspects user queries inside `POST /api/v2/ai/tasks` before invoking the orchestrator or Gemini | Verified: Instruction overrides, secret-extraction prompts, fabrication demands, and script tags return `400` immediately |
| **Approval Grounding & Immutability** | Blocks `APPROVED` when `antiFabricationPassed !== true` and rejects overwriting finalized decisions | Verified: Returns `409 Conflict` |
| **Client Bundle Secret Hygiene** | Automated scan of every compiled JS file under `/ch9/dist/assets/*.js` | Verified: `0` occurrences of `GEMINI_API_KEY`, private keys, or server secrets |
| **API 404 Safety** | Explicit JSON `404` catch-all on `/api/*` preventing HTML fallback leaks | Verified: Unknown `/api/v2/*` paths return structured JSON `404` |
| **Dependency Vulnerability Audit** | `bun audit` (root workspace) & `npm audit` (`/ch8/ch7_npm_audit.json`) | **Root:** `0` vulnerabilities across `607` packages (`186 ms`). **Ch7 isolated:** `0` vulnerabilities across `338` packages |
