# Security & Production Readiness Audit

**Audited Scope:** `server.ts`, `src/**`, `package.json`, `bun.lock`, `vite.config.ts`, `.env.example`, runtime HTTP endpoints.  
**Audit Policy:** Phase 1 is an inspection-only audit; verified safeguards and production blockers are documented below prior to Phase 2 remediation.

---

## 1. Dependency Security Scan (`bun audit`)

- **Command Executed:** `bun audit` (`bun audit v1.4.5`)
- **Packages Checked:** `295`
- **Result:** **0 vulnerabilities found** (`205.00ms`).

---

## 2. Threat Model Summary

### Untrusted Entry Points
1. `GET /api/v1/health` and `GET /api/v1/districts` — Public read endpoints.
2. `POST /api/v1/ai/research` — Accepts JSON `{ query, selectedDistrictId, language }`; triggers paid/quota-bound external Gemini API call.
3. `POST /api/v1/ai/report` — Accepts JSON `{ districtId, reportType }`; triggers external Gemini API call.
4. Client-side inputs: search boxes, financial numbers, scenario names (persisted to `localStorage`), CSV/Markdown client-side exports.

### Trust Boundaries & Sensitive Data Paths
- **Server Secret**: `process.env.GEMINI_API_KEY` (used exclusively inside `server.ts`).
- **Browser Storage**: `localStorage` stores only non-sensitive UI theme (`ap_econ_theme`) and user-saved Digital Twin scenarios (`ap_econ_saved_scenarios_v1`). No auth tokens or PII are stored in browser storage.

---

## 3. Safeguards Verified

| Security Area | Location | Verified Protection |
| :--- | :--- | :--- |
| **API Key Isolation** | `server.ts:17`, `vite.config.ts` | `GEMINI_API_KEY` is read only on the server via `process.env`; never bundled or sent to client (`grep` confirmed zero client occurrences). |
| **Safe DOM Rendering** | `src/**/*.tsx` | All UI text, AI outputs, and user inputs use React's escaped text bindings (`0` occurrences of `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function`). |
| **No Command / SQL Injection Surface** | `server.ts`, `src/**` | Zero shell execution (`exec`/`spawn`) and zero dynamic SQL string construction. |
| **Body Size Bound** | `server.ts:77` | `express.json({ limit: '1mb' })` prevents unbounded JSON payload memory exhaustion. |
| **Dependency Hygiene** | `bun.lock` | `0` known vulnerabilities across 295 resolved dependencies. |

---

## 4. Production Blockers & Security Findings

| ID | Severity | Area | File & Line | Finding & Impact | Recommended Fix (Phase 2) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | **Critical** | Missing Authentication & RBAC | `server.ts:76–218` | All `/api/v1/*` routes, including cost-incurring Gemini AI endpoints, are completely unauthenticated. Violates FR-001 and Ch. 39.5/40.3. | Add Firebase Auth (or JWT + bcrypt with server-side RBAC middleware) enforcing roles (`super_admin`, `admin`, `analyst`, `researcher`, `investor`, `viewer`). |
| **SEC-02** | **Critical** | Missing Rate Limiting | `server.ts:100–218` | No request throttling on `/api/v1/ai/research` or `/api/v1/ai/report`. An automated caller can exhaust Gemini API quota or trigger billing spikes. | Add `express-rate-limit` (or Redis-backed sliding window limiter) per IP/user on `/api/v1/ai/*` (e.g., 15 req/min) and global API cap. |
| **SEC-03** | **High** | Unvalidated Inputs & Prompt Injection Surface | `server.ts:102, 181–194` | `query` lacks max length (allows huge prompts up to 1MB); `reportType` is interpolated directly into the AI prompt without an allowlist; `selectedDistrictId` is unchecked. | Enforce strict Zod schemas with allowlisted `reportType`, canonical `districtId`, `query` max length (`1500` chars), and lower JSON limit (`64kb`). |
| **SEC-04** | **High** | Missing Security Headers & Explicit CORS | `server.ts:76` | No `helmet` headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`) and no explicit origin allowlist (`CORS_ORIGIN`). Note: avoid `X-Frame-Options: DENY` when embedded in preview iframes; use `frame-ancestors` carefully. | Configure explicit CORS allowlist from `process.env.CORS_ORIGIN` and safe HTTP security headers. |
| **SEC-05** | **Medium** | Raw Upstream Error Forwarding | `server.ts:165–174, 214–216` | Catch blocks return raw `err.message` to HTTP clients, risking leakage of upstream SDK internals or configuration details. | Log detailed errors server-side with structured JSON logging and return sanitized client-safe error codes/messages. |
| **SEC-06** | **Medium** | No Request Timeout on Upstream AI Calls | `server.ts:141, 199` | Live Gemini call took `49.06s` with no server-side timeout or cancellation, risking hung Express connections under load. | Add `AbortController` timeout (e.g., 45s) + SSE streaming so clients receive immediate progressive tokens. |
| **SEC-07** | **High** | No Persistent Database, Audit Logs, or Backups | Entire repo | No MongoDB/PostgreSQL storage, no immutable `audit_logs` collection (FR-018), no backup/RPO/RTO mechanism, and Analyst Review flags (`MlXaiRiskModule.tsx`) vanish on page reload. | Provision persistent database layer (PostgreSQL/PostGIS + MongoDB or Firestore) with server-side audit logging and scheduled backups. |
| **SEC-08** | **Medium** | CSV Formula Injection Hardening | `ExecutiveDashboard.tsx:167–200` | CSV export quotes district/region names, which is currently safe for static data, but once users can upload custom datasets/names, cells starting with `=`, `+`, `-`, `@` could trigger spreadsheet formula execution in Excel. | Prefix cells beginning with `=`, `+`, `-`, `@` with a single quote (`'`) during CSV export serialization. |
| **SEC-09** | **Low** | Environment Template Completeness | `.env.example` | Only documents `GEMINI_API_KEY` and `APP_URL`. Missing `PORT`, `CORS_ORIGIN`, `DATABASE_URL`, `MONGODB_URI`, `REDIS_URL` placeholders needed for production deployment. | Expand `.env.example` with non-secret placeholder keys as backend services are added. |

---

## 5. Production Readiness Conclusion

The application is **safe for local/preview analytical demonstration** (zero hardcoded secrets, zero XSS sinks, zero dependency vulnerabilities), but is **NOT production-ready for public internet or government deployment** until **SEC-01 through SEC-07** (Authentication/RBAC, Rate Limiting, Zod Validation, Persistent Database + Audit Logging, Structured Logging, and Timeouts) are implemented.
