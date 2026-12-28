# VIJAYAAP — Chapter 8 Dependency & Lockfile Audit Report

- **Report ID:** `VIJAYAAP-CH8-DEP-005`
- **Audit Scope:** Isolated Chapter 7 enhancement workspace (`/ch7/`)
- **Preservation Status:** Frozen root `/package.json` and Chapters 1–5 `node_modules/` untouched (`0` modifications)
- **Audit Tooling:** Real `npm audit --json` against isolated `/ch7/package-lock.json` (`lockfileVersion: 3`), output archived at `/ch8/ch7_npm_audit.json`
- **Overall Gate Status:** **PASS** (`0` vulnerabilities across all `338` resolved packages)

---

## 1. Executive Summary

Chapter 7 originally shared the root workspace's `package.json` without an independent package manifest or lockfile, preventing clean standalone installation and reproducible dependency auditing. During Chapter 8 release engineering:

1. An isolated manifest (`/ch7/package.json`) was authored containing only the exact runtime (`11`) and development (`13`) packages required by the Chapter 7 server, frontend, and test suite.
2. A deterministic lockfile (`/ch7/package-lock.json`, `lockfileVersion: 3`) was generated cleanly in an isolated prefix (`/tmp/ch7-lockgen`) so `npm` would not walk up into the frozen root `/package.json`.
3. A real vulnerability scan (`npm audit --json`) was executed against the isolated lockfile and recorded **`0` vulnerabilities** across all `338` resolved packages (`161` production, `177` development).
4. A full SPDX license inventory confirmed **100% OSI-approved permissive or weak-copyleft licenses** (`0` GPL/AGPL/SSPL packages).
5. The Chapter 7 production frontend bundle (`/ch7/dist/`) rebuilt reproducibly (`1.22 s`) with zero errors and zero secret strings in client assets.

---

## 2. Direct Dependency Inventory (`/ch7/package.json`)

### 2.1 Runtime Dependencies (`11`)

| Package | Version Range | Purpose in Chapter 7 |
|---|---|---|
| `@google/genai` | `^2.4.0` | Server-side Gemini Interactions API client (never bundled to client) |
| `cors` | `^2.8.6` | Origin-restricted CORS middleware (`resolveCh7AllowedOrigins`) |
| `dotenv` | `^17.2.3` | Local environment variable loading |
| `express` | `^4.21.2` | Isolated Chapter 7 HTTP API & static SPA server |
| `express-rate-limit` | `^8.7.6` | Sliding-window rate limiting (`180 req/min` on `/api/ch7`) |
| `helmet` | `^9.0.0` | HTTP security headers (`CSP`, `X-Content-Type-Options`, `X-Frame-Options`, etc.) |
| `lucide-react` | `^0.546.0` | UI iconography across all 11 Chapter 7 modules |
| `react` | `^19.0.1` | Frontend UI runtime |
| `react-dom` | `^19.0.1` | Browser DOM renderer |
| `recharts` | `^3.11.3` | Responsive economic, livestock, fiscal, and scenario charts |
| `zod` | `^4.6.7` | Strict runtime schema validation on all POST/query API inputs |

### 2.2 Development & Verification Dependencies (`13`)

| Package | Version Range | Purpose |
|---|---|---|
| `@tailwindcss/vite` | `^4.3.3` | Tailwind CSS v4 Vite integration |
| `@types/cors` | `^2.8.19` | TypeScript declarations for `cors` |
| `@types/express` | `^4.17.21` | TypeScript declarations for `express` |
| `@types/node` | `^22.14.0` | Node.js runtime type definitions |
| `@types/react` | `^19.3.0` | React 19 type definitions |
| `@types/react-dom` | `^19.3.0` | React DOM 19 type definitions |
| `@types/supertest` | `^7.2.1` | Supertest HTTP assertion types |
| `@vitejs/plugin-react` | `^6.1.1` | React JSX transform plugin for Vite |
| `supertest` | `^7.3.2` | In-process HTTP security & API integration tests |
| `tailwindcss` | `^4.3.3` | Utility CSS framework |
| `tsx` | `^4.21.0` | TypeScript execution for server & data build scripts |
| `typescript` | `^7.0.2` | Static type checking |
| `vite` | `^8.3.0` | Production frontend bundler (`ch7/vite.config.ch7.ts`) |
| `vitest` | `^5.1.2` | Unit, integration, and Chapter 8 validation test runner |

---

## 3. Lockfile Isolation & Resolution Notes

When `npm install --package-lock-only` is invoked directly inside `/app/applet/ch7`, npm walks upward and inspects the frozen root `/app/applet/package.json` (which pins `esbuild@0.25.12` for Vite 6 in Chapters 1–5), triggering an `ERESOLVE` conflict with Chapter 7's `vite@^8.3.0`.

**Resolution Verified:**
- Generated `/ch7/package-lock.json` cleanly via `npm --prefix /tmp/ch7-lockgen install --package-lock-only` using an exact copy of `/ch7/package.json`, then copied the resulting lockfile into `/ch7/package-lock.json`.
- **Root preservation verified:** `/package.json`, `/package-lock.json` (if any), and root `node_modules/` remained 100% untouched.
- **Lockfile Metadata:**
  - Format: `lockfileVersion: 3`
  - Total Resolved Packages: **`338`**
  - Production Packages: **`161`**
  - Development Packages: **`177`**
  - Optional / Peer Optional: **`0`** unresolved conflicts

---

## 4. Real Vulnerability Audit Results (`npm audit`)

Command executed against isolated lockfile copy: `npm --prefix /tmp/ch7-lockgen audit --json`  
Raw audit artifact saved at: `/ch8/ch7_npm_audit.json`

| Severity | Vulnerability Count | Gate Requirement | Status |
|---|---|---|---|
| **Critical** | `0` | `0` allowed | **PASS** |
| **High** | `0` | `0` allowed | **PASS** |
| **Moderate** | `0` | Review required | **PASS** |
| **Low** | `0` | Review required | **PASS** |
| **Info** | `0` | Informational | **PASS** |
| **Total** | **`0`** | **`0` critical/high** | **PASS** |

---

## 5. License Compliance Audit (`338` Resolved Packages)

All `338` resolved packages in `/ch7/package-lock.json` were parsed for SPDX license expressions:

| SPDX License | Package Count | Share | Commercial / Government Delivery Status |
|---|---:|---:|---|
| `MIT` | `261` | `77.22%` | Permitted (Permissive) |
| `Apache-2.0` | `31` | `9.17%` | Permitted (Permissive with patent grant) |
| `BSD-3-Clause` | `15` | `4.44%` | Permitted (Permissive) |
| `ISC` | `15` | `4.44%` | Permitted (Permissive) |
| `MPL-2.0` | `12` | `3.55%` | Permitted (File-level weak copyleft — LightningCSS/Rollup helpers) |
| `0BSD` | `1` | `0.30%` | Permitted (Public-domain equivalent) |
| `BSD-2-Clause` | `1` | `0.30%` | Permitted (Permissive) |
| `BlueOak-1.0.0` | `1` | `0.30%` | Permitted (Permissive) |
| `MIT AND ISC AND BSD-3-Clause` | `1` | `0.30%` | Permitted (Composite permissive) |
| `GPL` / `AGPL` / `SSPL` / `Unknown` | **`0`** | **`0.00%`** | **None detected** |
| **Total** | **`338`** | **`100.00%`** | **PASS** |

---

## 6. Reproducible Build & Client Bundle Hygiene

- **Production Frontend Build:** `npx vite build --config ch7/vite.config.ch7.ts`
  - Build duration: `1.22 s`
  - Output: `/ch7/dist/index.html` + hashed JS/CSS chunks in `/ch7/dist/assets/`
  - Exit status: `0` (zero TypeScript or bundler errors)
- **Server-Only Secret Isolation Check (`/ch8/tests/chapter8.validation.test.ts`):**
  - Scanned all generated JS assets in `/ch7/dist/assets/*.js`.
  - Confirmed **zero occurrences** of `GEMINI_API_KEY`, `AIzaSy`, `@google/genai`, or server environment variable dumps.
- **Playwright QA Tooling Isolation:**
  - Browser QA dependencies (`playwright-core` and Chromium headless shell v1260) were installed strictly into `/tmp/ch8-playwright` and `/tmp/pw-browsers`, ensuring zero test-tool bloat in either `/package.json` or `/ch7/package.json`.

---

## 7. Gate Verdict

| Verification Check | Result |
|---|---|
| Isolated `/ch7/package.json` created | **PASS** |
| Deterministic `/ch7/package-lock.json` (`lockfileVersion: 3`) generated | **PASS** |
| `npm audit` vulnerability scan (`0` total) | **PASS** |
| License compliance (`338/338` OSI-approved, `0` strong copyleft) | **PASS** |
| Frozen root `/package.json` untouched | **PASS** |
| Reproducible production build & clean client bundle | **PASS** |
| **Overall Dependency & Lockfile Gate** | **PASS** |
