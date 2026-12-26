# Repository Inventory — AP Economic Intelligence AI

**Inspection Date:** 2026-12-26  
**Workspace Root:** `/` (Container path: `/app/applet`)  
**Runtime Detected:** Node.js `v22.24.0`, Vite `v8.4.6` (declared `^8.3.0`), TypeScript `7.0.2`, Bun `v1.4.5`

---

## 1. Root & Configuration Files

| Path | Type | Purpose & Observed State |
| :--- | :--- | :--- |
| `/package.json` | Config | ESM (`"type": "module"`). Scripts: `dev` (`tsx server.ts`), `build` (`vite build`), `start` (`node server.ts`), `preview`, `clean`, `lint` (`tsc --noEmit`). **No `test` script.** |
| `/bun.lock` | Lockfile | Dependency lockfile covering 295 resolved packages (`bun audit`: 0 vulnerabilities). |
| `/.env.example` | Config | Declares `GEMINI_API_KEY` and `APP_URL` placeholders. Does **not** declare `PORT`, `MONGODB_URI`, `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, or `CORS_ORIGIN`. |
| `/.gitignore` | Config | Standard repository ignores. |
| `/index.html` | Entry | Loads Google Fonts (`IBM Plex Mono`, `Plus Jakarta Sans`, `Public Sans`), sets OpenGraph/Twitter meta tags, mounts `/src/main.tsx`. |
| `/metadata.json` | Metadata | App name `"AP Economic Intelligence AI"`, capability `"MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API"`. |
| `/tsconfig.json` | Config | `ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `noEmit: true`, `skipLibCheck: true`. Excludes `dist`. |
| `/vite.config.ts` | Config | Configures `@vitejs/plugin-react`, `@tailwindcss/vite`, asset-copy hook, `DISABLE_HMR` toggle. **Note:** Uses `__dirname` on line 22, emitting a Vite 8 native-loader deprecation warning. |
| `/README.md` | Docs | Comprehensive architecture and module overview written alongside initial app. |
| `/server.ts` | Backend | 238-line Express 4 server mounting Vite dev middleware / static `dist/` in prod, and exposing `/api/v1/health`, `/api/v1/districts`, `/api/v1/ai/research`, `/api/v1/ai/report`. |
| `/public/assets/aistudio/*` | Static | 8 raw pasted user text attachments from initial prompt (unused at runtime by app code). |

---

## 2. Frontend Source Inventory (`src/`)

| Path | Lines (Approx.) | Responsibility |
| :--- | :--- | :--- |
| `/src/main.tsx` | 6 | React 19 `createRoot` mount for `<App />` and `./index.css`. |
| `/src/index.css` | 40 | `@import "tailwindcss";`, `@custom-variant dark (&:where(.dark, .dark *));`, CSS font variables, `.tabular-nums`, scrollbar rules. |
| `/src/App.tsx` | 280 | Main enterprise shell: desktop/mobile sidebar (7 modules), top breadcrumb bar, global district switcher, Light/Dark mode toggle (`localStorage`), Markdown District Brief exporter, institutional footer. |
| `/src/types/economic.ts` | 215 | Shared TypeScript interfaces (`DistrictRecord`, `DeiWeights`, `ComputedDistrictAnalytics`, `InfrastructureNode`, `HistoricalLivestockRecord`, `CrosswalkRecord`, `InvestmentSector`, `FinancialProjectInput`, `FinancialResult`, `MonteCarloConfig`, `MonteCarloResult`, `PolicyDocument`, `DataSourceEntry`, `DaxMeasureSpec`, `ResearchMessage`, `ActiveModule`). |
| `/src/data/apDistricts.ts` | 670 | 26 `DistrictRecord` objects with `buildHistory()` synthetic back-caster, SVG choropleth paths, centroids, 53 undirected neighbor edges, plus 9 `AP_INFRASTRUCTURE_NODES`. |
| `/src/data/apSupplemental.ts` | 465 | `HISTORICAL_LIVESTOCK_13` (13 records), `DISTRICT_CROSSWALK` (13 mappings), `INVESTMENT_SECTORS` (8 sectors), `AP_POLICIES` (6 policies), `DATA_SOURCE_REGISTRY` (8 entries), `POWER_BI_DAX_MEASURES` (4 measures), `BLUEPRINT_PARTS` (10 parts). |
| `/src/utils/analytics.ts` | 495 | Pure TypeScript engines: `computeAllDistrictAnalytics`, `computeMoransI`, `computeInvestmentOpportunityScore`, `computeFinancialFeasibility`, `runMonteCarloSimulation`, `simulateDistrictDigitalTwin`, `formatInrCrore`, `formatInr`. |

### UI Workspace Components (`src/components/`)

| Component | Workspace | External Libs Used |
| :--- | :--- | :--- |
| `ExecutiveDashboard.tsx` | Executive Power BI Dashboard | `recharts`, `lucide-react` |
| `GisSpatialModule.tsx` | GIS & Spatial Economic Intelligence | `lucide-react` (pure SVG map) |
| `LivestockCrosswalkModule.tsx` | Livestock Census & 13→26 Crosswalk | `recharts` |
| `DigitalTwinModule.tsx` | Forecasting & 2034/2047 Digital Twin | `recharts`, `lucide-react`, `localStorage` |
| `InvestmentMonteCarloModule.tsx` | Investment, Financial Engine & Monte Carlo | `recharts`, `lucide-react` |
| `MlXaiRiskModule.tsx` | ML Classification, SHAP & Risk Desk | `recharts`, `lucide-react` |
| `PolicyAiResearchModule.tsx` | Policy KB, Gemini Research & Reports | `lucide-react`, `fetch('/api/v1/ai/*')` |

---

## 3. Installed Dependencies (`package.json`)

### Runtime Dependencies (10)
- `@google/genai`: `^2.4.0`
- `@tailwindcss/vite`: `^4.3.3`
- `@vitejs/plugin-react`: `^6.1.1`
- `dotenv`: `^17.2.3`
- `express`: `^4.21.2`
- `lucide-react`: `^0.546.0`
- `react`: `^19.0.1`
- `react-dom`: `^19.0.1`
- `recharts`: `^3.8.1` (installed via `install_applet_package`)
- `vite`: `^8.3.0`

### Dev Dependencies (9)
- `@types/express`, `@types/node`, `@types/react`, `@types/react-dom`, `autoprefixer`, `esbuild`, `tailwindcss`, `tsx`, `typescript`

---

## 4. Notable Blueprint Directories Absent from Current Repository

Compared with the Phase 1 master repository layout, the following directories do **not** yet exist:
- `ai/` (Python FastAPI, Scikit-learn, XGBoost, LightGBM, PyTorch, PyTorch Geometric, SHAP, LangGraph, RAG vector pipeline)
- `database/` (MongoDB Mongoose models, PostgreSQL/PostGIS DDL migrations, seed scripts)
- `datasets/` (`raw/`, `interim/`, `processed/`, `external/`, `metadata/` with SHA-256 checksums)
- `powerbi/` (`.pbix` templates, DAX files, Power BI REST embed backend)
- `infrastructure/` (Dockerfiles, `docker-compose.yml`, GitHub Actions CI/CD, Prometheus/Grafana monitoring)
- `tests/` (Vitest, React Testing Library, Supertest, Playwright, Pytest suites)
