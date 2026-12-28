# VIJAYAAP — Chapter 9 Unified Architecture Report

**Release Candidate:** `VIJAYAAP-Unified-RC-9.0.0`  
**Architecture Pattern:** Non-Destructive Layered Composition (`Frozen v1` + `Official v2` inside Isolated `/ch9/` RC Workspace)

---

## 1. High-Level System Architecture

```
                         ┌────────────────────────────────────────────────────────┐
                         │         Unified Frontend Shell (/ch9/dist/)            │
                         │  React 19 · Vite 8 · Tailwind v4 · Shared Firebase Auth│
                         │  • 12 Preserved Ch1–5 Workspaces (lazy from /src/)     │
                         │  • 7 Official 26-District Suite Views (/ch9/web/)      │
                         └──────────────┬─────────────────────────┬───────────────┘
                                        │ /api/v1/*               │ /api/v2/* (Bearer ID Token on AI/Admin)
                                        ▼                         ▼
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                    Unified Express Server (/ch9/server/unifiedServer.ts)                │
│  Helmet · Prod CORS Guard · 64 KB JSON Cap · Rate Limiters · Graceful SIGTERM/SIGINT   │
│  ┌────────────────────────────────────┐    ┌──────────────────────────────────────────┐ │
│  │ Frozen Ch1–5 App (server.ts)       │    │ Chapter 9 v2 Router (v2Router.ts)        │ │
│  │ • 30 unmodified /api/v1/* routes   │    │ • 14 versioned /api/v2/* routes          │ │
│  │ • Phases 1–19 ML/SHAP/GNN/Exports  │    │ • Firebase RS256 Auth (authAdapter.ts)   │ │
│  │ • Gemini v1 Research Proxy         │    │ • Admin/Analyst RBAC + Prompt Guard      │ │
│  └────────────────────────────────────┘    └────────────────────┬─────────────────────┘ │
└─────────────────────────────────────────────────────────────────┼───────────────────────┘
                                                                  │
                       ┌──────────────────────────────────────────┴───────────┐
                       ▼                                                      ▼
   ┌──────────────────────────────────────────┐          ┌──────────────────────────────────────────┐
   │ Unified Analytics Service                │          │ Official Data Adapter                    │
   │ (/ch9/services/unifiedAnalyticsService)  │          │ (/ch9/services/officialDataAdapter.ts)   │
   │ • Reuses Ch7 Engines A–L                 │          │ • Reads ch6/v6.0.0-snapshot-manifest.json│
   │ • 26-District Profiles, Investment, GIS, │          │ • Live SHA-256 Verification (13/13)      │
   │   Livestock, Scenarios, Agentic AI       │          │ • Lossless 26/26 District Join           │
   └──────────────────────────────────────────┘          └──────────────────────────────────────────┘
                       │                                                      │
                       ▼                                                      ▼
        [ Gemini API — Server-Side Only ]                  [ Firebase protean-cairn-24flp ]
        • GEMINI_API_KEY env-only                          • Client Auth + Named Firestore DB
        • Zero client bundle exposure                      • Existing firestore.rules Preserved
```

---

## 2. Architectural Design Decisions

1. **Zero-Destruction Composition of Frozen Chapters 1–5**:
   - Rather than copying or rewriting `server.ts` or `src/components/*`, `/ch9/server/unifiedServer.ts` imports `createApp()` from frozen `server.ts` and mounts `/api/v2/*` cleanly alongside all 30 existing `/api/v1/*` endpoints.
   - Similarly, `/ch9/web/UnifiedApp.tsx` lazy-loads all 12 accepted workspace components verbatim from `src/components/*` using `React.lazy` + `Suspense`, guaranteeing identical runtime behavior and zero regression risk to Phases 1–19.
2. **Centralized Chapter 6 Official Data Foundation**:
   - `/ch9/services/officialDataAdapter.ts` acts as the single gateway to `ch6/data/snapshots/v6.0.0-snapshot-manifest.json` (`13` raw dataset entries / `12` unique physical files) and `/ch7/data/ch7_prebuilt_bundle.json`.
   - Live SHA-256 verification runs directly against raw files on disk without duplicating ~65 MB of official data.
3. **Reusable Chapter 7 Analytical Engine Layer (Capabilities A–L)**:
   - `/ch9/services/unifiedAnalyticsService.ts` wraps and exposes all 12 Chapter 7 capabilities under `v2.0.0` contracts:
     - **A–C:** 26-District Official Economic Profiles, Sector Shares & Historical 13→26 Crosswalk
     - **D–E:** Investment Prioritization Matrix & Policy/Capex Scenario Simulator
     - **F–G:** 20th Livestock Census (13-district official) & State Fiscal Headline Integration
     - **H–I:** Spatial GIS Intelligence (`EPSG:4326`, 26-district coverage, 679 Gazette mandals)
     - **J–K:** Citation-Audited 7-Workflow Agentic AI Orchestrator & Human Governance Store
     - **L:** Multi-Format Provenance-Stamped Exports (`CSV`, `Markdown`, `JSON`, alongside preserved v1 `PDF` & `XLSX`)
4. **Stateless Cryptographic Firebase Authentication (`authAdapter.ts`)**:
   - Verifies real Firebase Auth RS256 JWT ID tokens using Node 22 `node:crypto` against Google's official X.509 certificate endpoint (`securetoken.googleapis.com/v1/x509/securetoken@system.gserviceaccount.com`) scoped to project `protean-cairn-24flp`.
   - Enforces `aud === 'protean-cairn-24flp'`, exact `iss`, non-empty `sub`, valid `exp`/`iat`, and `email_verified === true`.
   - Requires zero `firebase-admin` service-account private keys on disk while still supporting deterministic unit-test verifier injection for CI/Vitest suites.
5. **Firebase & Firestore Preservation**:
   - Firebase project `protean-cairn-24flp`, named Firestore database `ai-studio-apeconomicintell-5854b157-2f43-4804-bc3f-3ab46ba2687c`, `/firebase-applet-config.json`, `/firebase-blueprint.json`, and `/firestore.rules` remain completely unmodified.
   - All client-side Firestore reads/writes continue using the existing `FirebaseProvider` context.

---

## 3. Environment & Runtime Topology

| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `GEMINI_API_KEY` | Server-side only | Authenticated server-side Gemini API calls (never exposed to browser) |
| `NODE_ENV` | Server-side | Controls production CORS tightening (`localhost` excluded when `production`) |
| `CH9_ALLOWED_ORIGINS` / `APP_URL` | Server-side | Explicit allowlist of permitted web origins in staging/production |
| `CH9_PORT` | Server-side (default `3009` in isolated RC testing; `3000` on cutover) | Port binding for the unified server |
| `ADMIN_EMAILS` | Server-side (defaults to owner `chandrasekharuppu4438@gmail.com`) | Admin role authorization for governance approvals and audit logs |
