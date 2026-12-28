# VIJAYAAP — Chapter 10 Security Audit Report

**Audit Scope:** Root Phase 1–6 codebase (`server.ts`, `src/`, `Dockerfile`, `firestore.rules`, `package.json`, `dist/assets/`), plus dependency audit (`bun audit` on `bun.lock`).  
**Date:** 2026-12-27

---

## 1. Dependency Vulnerability Audit

| Lockfile / Scope | Tool Executed | Result |
| :--- | :--- | :--- |
| Root workspace (`/bun.lock`) | `bun audit` (`v1.4.5`) | **`No vulnerabilities found (checked 607 packages) [191.00 ms]`** |
| Co-located Chapter 7 (`/ch8/ch7_npm_audit.json`) | Prior `npm audit` archive | `0` vulnerabilities across `338` packages *(not re-run in this turn)* |

> **Documentation Correction:** Earlier `docs/FINAL_CLIENT_SUBMISSION/KNOWN_LIMITATIONS.md` reported 3 transitive vulnerabilities in `exceljs@4.4.0` (`unzipper`, `uuid`). Current `package.json` includes `overrides: { "unzipper": "^0.12.5", "uuid": "^11.1.1" }`, and live `bun audit` now confirms **0 vulnerabilities across 607 packages**.

---

## 2. Client Bundle Secret Scan (`dist/assets/*.js`, `30` Files)

| Pattern Scanned | Matches Found | Assessment |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | `0` | Clean — server-side only |
| `BEGIN (RSA \| EC )?PRIVATE KEY` | `0` | Clean |
| GitHub PAT (`ghp_*`) | `0` | Clean |
| `service_account` | `0` | Clean |
| `AIza...` | `1` (`index-rUTUl1L0.js`: `AIzaSyCELQ...`) | **Public Firebase web client config key** from `firebase-applet-config.json` (expected by Firebase Web SDK; restricted by authorized domains & Firestore rules, NOT a Gemini server key) |

---

## 3. Application Security Controls Matrix

| Control Area | Implementation | Status |
| :--- | :--- | :---: |
| **API Auth & Fail-Closed Production Guard** | `server.ts` enforces `REQUIRE_API_AUTH=true` in `NODE_ENV=production` and verifies RS256 Firebase ID tokens | **PASS (Verified via unit/mock tests)** |
| **Admin RBAC (`data-quality/ingest`)** | `requireFirebaseAuth` + `requireAdmin` | **PASS** |
| **Security Headers (`helmet`)** | Production CSP (`default-src 'self'`, Firebase/OSM/Google allowances), `SAMEORIGIN` frameguard (unless `ALLOW_IFRAME_PREVIEW=true`), `x-powered-by` disabled | **PASS** |
| **Rate Limiting (`express-rate-limit`)** | General `120 / 15m`, AI `15 / 15m`, ML `30 / 15m`, Export/Jobs `30 / 15m` | **PASS** |
| **Input Validation (`zod`)** | Strict schemas on all POST/query/param routes; filename path-traversal check (`validateOriginalFilename`); ExcelJS formula/external-link rejection | **PASS** |
| **CSV Formula Injection Defense** | `escapeCsvCell()` prefixes `= + - @ \t \r` with `'` | **PASS** |
| **JSON Payload Cap & Safe Error Handling** | `express.json({ limit: '64kb' })`; clean `400` malformed JSON, `413` oversized, JSON `404` for unknown `/api/*` (added in Ch10), sanitized `502`/`503`/`504` AI errors | **PASS** |
| **Firestore Security Rules** | Default-deny, verified email, strict field allowlists, anti-escalation; `npx eslint firestore.rules` exit `0` | **PASS** |
| **Container Non-Root Execution** | `Dockerfile` runs as `USER node` on `node:22-alpine` | **PASS** |
| **Prompt-Injection Defenses** | `<user_question>` delimiter + system instruction + post-hoc `POL-*` & numeric grounding audit | **PARTIAL** (no pre-model regex blocker on root `/api/v1/ai/*`) |
| **Production CORS Allowlist** | `buildAllowedOrigins()` blocks unlisted origins but **retains `http://localhost:3000` and `http://127.0.0.1:3000` even when `NODE_ENV=production`** | **NEEDS FOLLOW-UP** (kept for `tests/api.test.ts` compatibility; tighten prior to strict gov prod) |
| **Unauthenticated SSE `/api/v1/events/stream`** | Rate-limited; browser `EventSource` cannot send `Authorization: Bearer` headers | **KNOWN LIMITATION** |
| **Live Firebase & Gemini Pen-Test / Soak** | Requires authorized staging credentials | **BLOCKED** |
