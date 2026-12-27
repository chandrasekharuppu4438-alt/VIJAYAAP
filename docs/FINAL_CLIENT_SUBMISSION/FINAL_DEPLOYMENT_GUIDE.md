# Final Deployment Guide — AP Economic Intelligence AI

---

## 1. Prerequisites

- **Node.js 22+** and **npm** (or **Docker** + **Docker Compose** for containerized deployment)
- **Google Gemini API Key** (`GEMINI_API_KEY`) for live AI Research & Report endpoints
- **Firebase Project** (configured in `firebase-applet-config.json`) with Google Sign-In enabled

---

## 2. Environment Variables

Create a `.env` file from `.env.example`:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"
CORS_ALLOWED_ORIGINS="https://your-production-domain.com"
NODE_ENV="production"
PORT="3000"
```

---

## 3. Local Production Startup

```bash
# 1. Install dependencies
npm install

# 2. Build the React 19 + Vite 8 production bundle into dist/
npm run build

# 3. Start the production Express server on port 3000
NODE_ENV=production node ./node_modules/tsx/dist/cli.mjs server.ts
```

Verify health: `GET http://localhost:3000/api/v1/health` -> `{"status":"ok","service":"ap-economic-intelligence-api","districtsCount":26,...}`

---

## 4. Docker Deployment (`Dockerfile` & `docker-compose.yml`)

`Dockerfile` uses a multi-stage `node:22-alpine` build running as non-root user `node` with a built-in `/api/v1/health` `HEALTHCHECK`. (Updated to fall back to `npm install` when `package-lock.json` is absent.)

```bash
# Ensure .env exists in VIJAYAAP/ before running docker compose
cp .env.example .env
# Edit .env with your real GEMINI_API_KEY and APP_URL

docker compose up --build -d
```

---

## 5. CI/CD & Observability

- **GitHub Actions (`.github/workflows/ci.yml`):** Automatically runs `npm install`, `npm run lint`, `npm test`, and `npm run build` on every push/PR to `main`.
- **Prometheus Metrics:** Scrape `GET /api/v1/metrics` (`text/plain; version=0.0.4`) for process, HTTP request, SSE connection, and async job queue metrics.
- **Cloud Run & Firestore Backups:** Follow `docs/operations/PRODUCTION_RUNBOOK.md` for Google Cloud Run deployment and scheduled `gcloud firestore export` backup/restore procedures.
