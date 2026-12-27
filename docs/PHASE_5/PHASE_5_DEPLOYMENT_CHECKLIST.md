# VIJAYAAP — Phase 5 Deployment & DevOps Checklist (Workstream 5M)

**Branch:** `phase-3/gis-intelligence`

## 1. Implemented DevOps & Configuration Controls
- **Docker Readiness (`Dockerfile`):** Upgraded `HEALTHCHECK` to probe `http://127.0.0.1:3000/api/v1/ready` (verifies Express readiness and 26 districts loaded).
- **CI Quality Gates (`.github/workflows/ci.yml`):**
  - Triggers on `main` and `phase-3/gis-intelligence`.
  - Runs `oven-sh/setup-bun@v2` + `bun audit` against `bun.lock`.
  - Runs `npm run lint`, `npm test`, `npm run build`, and scans `dist/assets/` for leaked `GEMINI_API_KEY` or `BEGIN PRIVATE KEY` patterns.
- **Environment Validation (`src/config/envValidation.ts`):** Validates `NODE_ENV` (`development` / `staging` / `production` / `test`), requiring `REQUIRE_API_AUTH=true` and `APP_URL` or `CORS_ALLOWED_ORIGINS` in staging/production without exposing secrets.

## 2. Pre-Deployment & Rollback Checklist
1. Set `NODE_ENV=production`, `REQUIRE_API_AUTH=true`, `APP_URL`, `CORS_ALLOWED_ORIGINS`, `GEMINI_API_KEY`, and Firebase Admin credentials in the secret manager (never in source control).
2. Confirm `GET /api/v1/ready` returns `200` and `GET /api/v1/metrics` is scraped by Prometheus.
3. Verify Firestore security rules are deployed and Admin custom claims are provisioned via trusted server-side Firebase Admin tooling.
4. **Rollback:** Revert to the previous container image / commit SHA (`7e352ff` on `main` for Phase 2 baseline) and re-verify `/api/v1/ready`.
