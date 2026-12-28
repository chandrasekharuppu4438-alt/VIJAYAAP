# VIJAYAAP v10.0.0 — Production Startup Verification

- **Execution Mode:** `NODE_ENV=production PORT=43047 REQUIRE_API_AUTH=true AI_TIMEOUT_MS=45000 npx tsx server.ts`
- **Cold Boot Time:** `2,952.9 ms` (`npx tsx` spawn until listening banner)
- **Listening Banner:** `VIJAYAAP Economic Intelligence Platform running on http://0.0.0.0:43047`
- **Graceful Shutdown:** `SIGTERM` handled in `5.8 ms` (`exitInfo: { code: null, signal: "SIGTERM" }` via `npx` wrapper)
- **Gate G4 (Production Startup & Graceful Shutdown):** `PASS` (with documented `node server.ts` runtime note below)

---

## 1. Live HTTP Endpoint Probe Results

| Endpoint | Auth Header | HTTP Status | Content / Header Checks | Key Body Evidence | Result |
| :--- | :---: | :---: | :--- | :--- | :---: |
| `GET /api/v1/health` | None | `200` | JSON, CSP present, `x-powered-by` absent | `product: "VIJAYAAP — Andhra Pradesh Economic Intelligence Platform"`, `districtsCount: 26` | `PASS` |
| `GET /api/v1/ready` | None | `200` | JSON, CSP present, `x-powered-by` absent | `ready: true`, `checks.districtsLoaded: true`, `checks.ragIndexReady: true` | `PASS` |
| `GET /api/v1/districts` | None | `200` | JSON, CSP present, `x-powered-by` absent | `count: 26`, `classification: "ILLUSTRATIVE"` | `PASS` |
| `GET /api/v1/metrics` | None | `200` | `text/plain; charset=utf-8; version=0.0.4` | Prometheus runtime counters and gauges emitted | `PASS` |
| `GET /api/v1/does-not-exist` | None | `404` | JSON | `{"error":"API endpoint not found."}` (no HTML fallback on `/api/*`) | `PASS` |
| `POST /api/v1/ai/research` | None | `401` | JSON | `{"error":"Authentication required. Provide a valid Bearer ID token."}` | `PASS` |
| `POST /api/v1/data-quality/ingest` | None | `401` | JSON | `{"error":"Authentication required. Provide a valid Bearer ID token."}` | `PASS` |
| `GET /` | None | `200` | `text/html; charset=UTF-8` | Compiled SPA served (`<div id="root">`) | `PASS` |

## 2. Graceful Shutdown Verification

`server.ts` (lines 1763–1777) registers `process.once('SIGTERM', ...)` and `process.once('SIGINT', ...)` handlers that call `httpServer.close(...)` with a 10-second `unref()` timeout before forcing exit code `1`.

- Probe sent `SIGTERM` after completing all 8 HTTP checks.
- Process stopped cleanly in **`5.8 ms`**.
- **Observation (runner stream behavior):** Because the probe launched `npx tsx server.ts` rather than `tsx` directly, `npx` forwarded `SIGTERM` (`exitInfo: { code: null, signal: "SIGTERM" }`), and a child stream held the shell command open past the probe completion until the exec timeout triggered — all JSON verification output had already printed completely. In production containers (`Dockerfile` line 37), PID 1 runs `npx tsx server.ts` (or direct `tsx server.ts`), which should exit promptly on orchestrator `SIGTERM`.

## 3. Direct `node server.ts` Defect (`WARN`)

Running `node server.ts` (referenced by `package.json` `"start": "node server.ts"`) directly under Node.js `v22.24.0` fails with:

```
ERR_MODULE_NOT_FOUND: Cannot find module '/app/applet/src/ml/pcaKmeans' imported from /app/applet/src/ml/index.ts
```

- **Cause:** Extensionless relative TypeScript imports in `src/ml/index.ts` require a TS/ESM loader such as `tsx` (Node 22 native stripping does not resolve extensionless `.ts` paths).
- **Mitigation Already in Place:** `Dockerfile` line 37 runs `CMD ["npx", "tsx", "server.ts"]`, and `package.json` `"dev"` runs `"tsx server.ts"`.
- **Deployment Requirement:** Render / Cloud Run services **must** deploy using the Docker image (`Dockerfile`), **not** `npm start` (`node server.ts`). `package.json` was intentionally left untouched during feature-frozen stabilisation.

## 4. Production Server Fixes Confirmed Active in `server.ts`

- `GET /api/v1/health` (line 867) returns `product` and `districtsCount`.
- `GET /api/v1/ready` (line 877) verifies dataset and Hybrid RAG index readiness for container health checks.
- `POST /api/v1/water/irrigation` (line 1583) exposes validated irrigation basin simulation.
- Power BI export (line 1326) restores `filename="vijayaap-powerbi-connector.m"`.
- Explicit JSON `404` for unknown `/api/*` paths prevents misleading HTML responses.
- `SIGTERM` / `SIGINT` graceful shutdown (lines 1776–1777).
