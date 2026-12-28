# VIJAYAAP — Chapter 9 Frontend Integration Report

**Unified Entry:** `/ch9/index.html` → `/ch9/web/main.tsx` → `/ch9/web/UnifiedApp.tsx`  
**Build Configuration:** `/ch9/vite.config.ch9.ts` → `/ch9/dist/`  
**Design Continuity:** Institutional government intelligence aesthetic, shared Tailwind v4 design tokens, shared dark/light theme, shared district context, and zero duplicate dashboards.

---

## 1. Unified 19-View Workspace Architecture

The unified navigation sidebar cleanly organizes all **12 preserved Chapters 1–5 workspaces** alongside **7 non-overlapping Official 26-District Suite views** without duplicating the Executive Dashboard:

### Group A — Core Intelligence & Preserved Workspaces (12 Original Chapters 1–5 Views)
All 12 components are lazy-loaded verbatim from `/src/components/*`:
1. `ExecutiveDashboard` (`executive`) — Flagship State & District Executive Overview
2. `DistrictComparisonModule` (`compare`) — Multi-District Benchmarking
3. `GisSpatialModule` (`gis`) — Interactive Leaflet Spatial GIS Intelligence
4. `LivestockCrosswalkModule` (`livestock`) — Livestock & Rural Economy Analytics
5. `DigitalTwinModule` (`digital-twin`) — Economic Digital Twin Simulation
6. `InvestmentMonteCarloModule` (`investment`) — Investment Risk & Monte Carlo Modeling
7. `MlXaiRiskModule` (`ml-xai`) — Genuine ML, SHAP Explainability & Spatial GCN
8. `CapitalOptimizerModule` (`capital-optimizer`) — State Budget & Capital Allocator
9. `ShockStressLabModule` (`stress-lab`) — Macroeconomic Shock & Stress Testing
10. `PolicyIncentiveLabModule` (`policy-lab`) — Industrial Policy & Incentive Modeling
11. `PolicyAiResearchModule` (`ai-research`) — Chapters 1–5 Policy AI Research Desk
12. `EnterpriseBiExportModule` (`bi-export`) — PDF, Excel (`.xlsx`), CSV & Cabinet Dossier Exports

### Group B — Official 26-District Suite (7 Chapter 9 Integrated Views)
Implemented in `/ch9/web/components/UnifiedEnterpriseViews.tsx` backed by `/api/v2/*`:
13. **Advanced District Intelligence** (`v2-district-intel`) — Side-by-side Official FY 2023–24 DES GDDP (`OFFICIAL_OBSERVATION`) vs. Calibrated 2024–25 Analytical Baseline (`MODEL_ESTIMATE`), Gazette mandal counts, and explicit `UNAVAILABLE_OFFICIAL_DATA` transparency panel.
14. **Investment Prioritization** (`v2-investment-priority`) — 26-district readiness matrix, tier filters, regional breakdown, and CSV/Markdown/JSON export triggers.
15. **Historical Data Harmonization** (`v2-historical-harmonization`) — Undivided 13-district → 26-district reorganization lineage & 20th Livestock Census (2019, `33,968,690` total) with clear 26-district unavailability guardrails.
16. **Advanced Economic Scenarios** (`v2-advanced-scenarios`) — Preset & custom capex policy simulator backed by `POST /api/v2/scenarios/simulate` with conditional projection badges.
17. **Integrated Fiscal & Sector** (`v2-fiscal-sector`) — Official state-level AP Budget & CAG/RBI fiscal headlines (`gsdpCurrentLakhCr`, `netExpenditureCr`, `revenueReceiptsCr`, `capitalOutlayCr`, `fiscalDeficitPctGsdp`) separated from unavailable district CFMS actuals.
18. **Agentic AI Decision Support** (`v2-agentic-ai`) — 7 audited research workflows wired to live Firebase Authentication (`user.getIdToken()`), displaying Analyst execution controls and Admin-only approval/rejection + governance audit drawer.
19. **Vision 2047 Intelligence** (`v2-vision-2047`) — Long-horizon conditional growth trajectory (`7.2%` baseline vs. `12.5%` / `15.0%` Swarna Andhra pathways) with clear `CONDITIONAL_PROJECTION` provenance banners.

---

## 2. Shared Cross-Cutting Shell Capabilities

- **Single Shared `selectedDistrictId` State:** Changing the active district in the top bar or inside any workspace synchronizes across all 19 views (`26/26` exact slug compatibility).
- **Shared Firebase Auth Session:** Wrapped in existing `FirebaseProvider` (`src/components/FirebaseProvider.tsx`); authenticated users automatically attach fresh Bearer ID tokens to `/api/v2/ai/*` and `/api/v2/admin/governance` requests.
- **Shared Command Palette & Keyboard Navigation:** Existing `CommandPalette` supports quick switching across workspaces and districts.
- **Shared Theme & Accessibility:** Persistent light/dark theme toggle, responsive mobile drawer navigation (`< 1024px`), ARIA landmarks, and `ErrorBoundary` fallback protection.

---

## 3. Real 4-Viewport Chromium Visual & Runtime QA

Executed via `/ch9/scripts/runUnifiedQaAndBenchmarks.ts` against the live unified server serving `/ch9/dist/` (results archived in `/ch9/ch9_qa_benchmark_report.json` and visually inspected in `/ch9/screenshots/01–06*.png`):

| Viewport Profile | Dimensions | Module Captured | Horizontal Overflow | Console Errors | Page Errors | Failed HTTP Requests |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| Desktop Wide | `1440 × 900` | `executive` | `0 px` | `0` | `0` | `0` |
| Desktop Laptop | `1280 × 800` | `v2-district-intel` | `0 px` | `0` | `0` | `0` |
| Tablet Portrait | `768 × 1024` | `v2-investment-priority` | `0 px` | `0` | `0` | `0` |
| Mobile Modern | `390 × 844` | `v2-advanced-scenarios` | `0 px` | `0` | `0` | `0` |

Additionally, automated click-through navigation verified **13 core + v2 workspaces** (`executive`, `compare`, `gis`, `livestock`, `digital-twin`, `investment`, `v2-district-intel`, `v2-investment-priority`, `v2-historical-harmonization`, `v2-advanced-scenarios`, `v2-fiscal-sector`, `v2-agentic-ai`, `v2-vision-2047`) with **`0` page errors** and **`0 px` horizontal overflow** on every screen.

### Visual Defects Caught & Fixed During QA
1. **`UnifiedFiscalSectorView` Field Binding (Screenshot 06):** Initial visual inspection surfaced a runtime error reading `bundle.stateFiscalHeadline` due to mismatched property names. Fixed to bind exact `StateFiscalYearSummary` properties (`gsdpCurrentLakhCr`, `netExpenditureCr`, `revenueReceiptsCr`, `capitalOutlayCr`, `fiscalDeficitPctGsdp`), rebuilt `/ch9/dist/`, re-ran Playwright, and visually re-verified clean rendering.
2. **`UNAVAILABLE_OFFICIAL_DATA` Badge Overflow at `1280px` (Screenshot 02):** Tightened the status badge typography (`text-xs font-mono`) inside the 3-column KPI grid at `1280 × 800`, rebuilt, and visually re-verified clean card alignment.
