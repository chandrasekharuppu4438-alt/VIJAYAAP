# VIJAYAAP v10.0.0 — Render Final Acceptance Report

- **Target Service URL:** `https://vijayaap.onrender.com`
- **Service Modified / Redeployed:** **No** (read-only HTTP probes only)
- **Deployed Commit SHA:** **Unavailable via public HTTP headers** (`rndr-id` emitted only; inspect Render Dashboard → Deploys)
- **Gate G12 (Render Staging QA Completed):** `PARTIAL` / `BLOCKED` *(older deployed revision detected + browser UI checks require owner run)*

---

## 1. Critical Finding — Deployed Service Is Running an Older Revision

Live read-only probes executed on `2026-12-28T08:31Z–08:32Z` (after waking the service from Render cold start) prove empirically that `https://vijayaap.onrender.com` is **NOT** running the stabilised Chapter 10 codebase:

| Endpoint / Check | Local Stabilised Build (`server.ts`) | Live `https://vijayaap.onrender.com` | Match? |
| :--- | :--- | :--- | :---: |
| `GET /api/v1/health` body | Includes `"product": "VIJAYAAP — Andhra Pradesh Economic Intelligence Platform"` | Missing `product` field (`{"status":"ok","service":"ap-economic-intelligence-api","districtsCount":26,...}`) | **NO (Older)** |
| `GET /api/v1/health` (`Origin: http://localhost:3000`) | Rejected (no `access-control-allow-origin`) | Returned `access-control-allow-origin: http://localhost:3000` | **NO (Older)** |
| `GET /api/v1/ready` | `200` JSON (`ready: true`) | `200 text/html` (SPA catch-all; route absent) | **NO (Older)** |
| `GET /api/v1/does-not-exist` | `404` JSON `{"error":"API endpoint not found."}` | `200 text/html` (SPA catch-all) | **NO (Older)** |
| `POST /api/v1/water/irrigation` | Active validated endpoint | `404 text/html` (`Cannot POST /api/v1/water/irrigation`) | **NO (Older)** |
| `GET /api/v1/bi/powerbi-template.m` | `filename="vijayaap-powerbi-connector.m"` | `filename="ap-economic-intelligence-powerbi.m"` | **NO (Older)** |
| `GET /api/v1/districts` | `200` JSON, `26` districts, `ILLUSTRATIVE` | `200` JSON, `26` districts, `ILLUSTRATIVE` | Yes |
| `GET /api/v1/metrics` | `200` Prometheus text | `200` Prometheus text | Yes |
| `POST /api/v1/ai/research` (no auth) | `401` JSON | `401` JSON | Yes |
| `POST /api/v1/data-quality/ingest` (no auth) | `401` JSON | `401` JSON | Yes |
| `GET /api/v1/health` (`Origin: https://untrusted.attacker.example`) | Rejected (no ACAO) | Rejected (no ACAO) | Yes |
| Security Headers (CSP, HSTS, `SAMEORIGIN`, no `x-powered-by`) | Present | Present (`max-age=31536000; includeSubDomains`) | Yes |
| `GET /` | `200` HTML | `200` HTML (`<title>AP Economic Intelligence AI...`) | Yes |

> **Deployment Note:** Initial 10-second `curl` probes timed out (`0 bytes`) while the instance was sleeping on cold start; once awake (~2 s), all probes responded over `HTTP/2`. Note that `render.yaml` is not present in `/app/applet`, so Render configuration must be verified directly in the Render Dashboard (ensure Docker build using `Dockerfile`, `NODE_ENV=production`, `REQUIRE_API_AUTH=true`, `APP_URL=https://vijayaap.onrender.com`, `CORS_ALLOWED_ORIGINS` as needed, `AI_TIMEOUT_MS=45000`, and health check path `/api/v1/ready` after deploying the approved commit).

## 2. Automated Browser UI QA Status

**`NOT RUN`** — `playwright` is not installed in `node_modules` inside this container, and no headless browser automation is available.

### Owner Live Browser Checklist (Run After Deploying Approved v10.0.0 Commit)
Verify each item in Chrome/Edge at viewports **`1920×1080`**, **`1440×900`**, **`1024×768`**, **`768×1024`**, and **`390×844`**:

- [ ] **1. Homepage & Initial Load** — No broken images/styles, clean title/branding.
- [ ] **2. Executive Dashboard** — KPIs and 26-district rollups render accurately.
- [ ] **3. Navigation** — All 12 workspaces switch smoothly with zero blank screens.
- [ ] **4. District Data** — District views display `ILLUSTRATIVE` baseline notices.
- [ ] **5. GIS Map** — Leaflet tiles and district overlays load cleanly.
- [ ] **6. Charts & Analytics** — Recharts visualizations render without clipping.
- [ ] **7. Search & Filters** — District/region filters respond and reset accurately.
- [ ] **8. PDF Export** — Authenticated district brief / cabinet dossier download succeeds.
- [ ] **9. Excel Export** — Authenticated workbook `.xlsx` download opens cleanly.
- [ ] **10. Power BI Connector** — `/api/v1/bi/powerbi-template.m` downloads `vijayaap-powerbi-connector.m`.
- [ ] **11. Mobile Layout (`390×844`)** — No horizontal overflow or overlapping controls.
- [ ] **12. DevTools Console & Network** — Zero JS exceptions, zero unexpected `4xx`/`5xx`, zero exposed secrets.
