# VIJAYAAP — Production Monitoring & Observability Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Observability Endpoints:** `GET /api/v1/health`, `GET /api/v1/ready`, `GET /api/v1/metrics`

---

## 1. Availability & Readiness Probes

| Probe | Endpoint | Expected Response | Recommended Interval | Failure Threshold |
| :--- | :--- | :--- | :---: | :---: |
| **Liveness** | `GET /api/v1/health` | `200 OK` (`status: "ok"`, `districtsCount: 26`) | `30s` | `3` consecutive failures |
| **Readiness** | `GET /api/v1/ready` | `200 OK` (`ready: true`, `districtsLoaded: true`, `ragIndexReady: true`, `firebaseConfigPresent: true`, boolean `geminiConfigured`) | `30s` | `3` consecutive failures (stop routing traffic) |
| **External Uptime Check** | `GET https://<DOMAIN>/api/v1/ready` | `200 OK` from Cloud Monitoring uptime check | `60s` | Alert on `2` failed regions |

---

## 2. Prometheus Metrics Catalog (`GET /api/v1/metrics`)

Exposed in standard `text/plain; version=0.0.4; charset=utf-8` format (scrape interval `30s`):

| Metric Name | Type | Description | Recommended Alert Threshold |
| :--- | :---: | :--- | :--- |
| `ap_econ_uptime_seconds` | gauge | Node.js process uptime in seconds | Unexpected reset `< 60s` (crash loop check) |
| `ap_econ_http_requests_total` | counter | Total `/api/v1/*` requests handled | Baseline traffic monitoring |
| `ap_econ_http_errors_5xx_total` | counter | Total `/api/v1/*` HTTP 5xx responses | Alert if 5xx error ratio `> 1%` over 5 minutes |
| `ap_econ_sse_subscribers` | gauge | Active `/api/v1/events/stream` SSE connections | Monitor concurrency vs Cloud Run instance cap |
| `ap_econ_jobs_active` | gauge | Currently executing async compute jobs | Alert if stuck `> 5` minutes |
| `ap_econ_jobs_completed_total` | counter | Total completed async compute jobs | Throughput tracking |
| `ap_econ_jobs_failed_total` | counter | Total failed async compute jobs | Alert on any sustained failure spike (`>= 3` in 15 min) |
| `ap_econ_memory_heap_used_bytes` | gauge | V8 heap usage in bytes | Warn `> 550 MB` |
| `ap_econ_memory_rss_bytes` | gauge | Process resident set size in bytes | Warn `> 750 MB`, Critical `> 900 MB` (1024M container cap) |

---

## 3. Domain-Specific Monitoring Areas

| Monitoring Area | Signal / Log Pattern | Operational Action |
| :--- | :--- | :--- |
| **API Errors & Validation Failures** | HTTP `400`, `404`, `413`, `429`, `500` in Cloud Run request logs; `[server] Unhandled API error:` | Investigate `500` immediately; review sudden `429` spikes for abuse or quota saturation. |
| **Gemini AI Availability** | `checks.geminiConfigured` on `/api/v1/ready`; `[api/v1/ai/research] Request failed:` or `[api/v1/ai/chat/stream] Stream failed:` | Check GCP Gemini API quotas & billing; verify offline Hybrid RAG fallback remains responsive. |
| **Firebase Auth & Firestore** | Firebase Console → Authentication (sign-in errors) & Cloud Firestore → Usage / Rules evaluations (denied reads/writes) | Track denied writes for attempted rule violations or misconfigured user verification status. |
| **Export Subsystem** | Latency & status codes on `/api/v1/export/brief.pdf`, `/cabinet-dossier.pdf`, `/workbook.xlsx`, `/bi/tables/*` | Alert on non-`200` responses or p95 export latency `> 8s`. |
| **Container Graceful Shutdown** | `[server] Received SIGTERM. Draining active connections...` → `[server] HTTP server closed cleanly.` | Confirm zero forced 8-second shutdown timeouts during Cloud Run rollouts. |
