# VIJAYAAP — Operational Incident Response Guide

**Product:** VIJAYAAP — Andhra Pradesh Economic Intelligence Platform  
**Scope:** Backend Availability, API Errors, Gemini AI Outages, Firebase/Auth Issues, Exports & Security Incidents

---

## 1. Incident Severity Classification

| Severity | Criteria | Target Response | Escalation |
| :---: | :--- | :---: | :--- |
| **SEV-1 (Critical)** | Full platform outage (`GET /api/v1/ready` failing), suspected secret/data exposure, or unauthorized Firestore access | `< 15 min` | Platform Owner + Cloud/Security Lead |
| **SEV-2 (High)** | Sustained API 5xx `> 5%`, PDF/Excel export subsystem failing, or Firebase Google Sign-In failing across all users | `< 1 hour` | On-Call Engineer + Platform Admin |
| **SEV-3 (Medium)** | Gemini AI rate limits / degraded latency (offline Hybrid RAG fallback active), single workspace UI error, elevated memory usage | `< 4 hours` | Platform Engineer |
| **SEV-4 (Low)** | Cosmetic layout issue, documentation discrepancy, non-critical dependency advisory | Next maintenance window | Engineering Backlog |

---

## 2. Incident Triage & Resolution Playbooks

### Playbook 1 — Backend Unavailable / Readiness Probe Failing (`503` or Timeout)
1. Check `GET /api/v1/health` and `GET /api/v1/ready` plus Cloud Run container logs.
2. Inspect `ap_econ_memory_rss_bytes` and container OOM events in Cloud Logging.
3. If caused by a recent release, immediately roll back Cloud Run traffic (`VIJAYAAP_ROLLBACK_AND_RECOVERY_GUIDE.md`).

### Playbook 2 — Elevated API 5xx Errors or High Latency
1. Scrape `GET /api/v1/metrics` and inspect `ap_econ_http_errors_5xx_total` and `ap_econ_jobs_failed_total`.
2. Check Cloud Run logs for `[server] Unhandled API error:` entries (client responses stay sanitized JSON `500`).
3. Verify no upstream payload exceeded `64kb` (`413`) or hit rate limits (`429`).

### Playbook 3 — Gemini API Unavailable, Timed Out, or Quota Exhausted
1. Check `GET /api/v1/ready` → `checks.geminiConfigured`.
2. **Expected Continuity:** If `GEMINI_API_KEY` is unset, `POST /api/v1/ai/chat/stream` automatically returns a deterministic **VIJAYAAP Offline Grounded Brief** from Hybrid RAG so users still receive verified metrics.
3. If key is set but upstream returns `429` / `503` / timeout: inspect GCP Gemini API quota & billing dashboard, verify `AI_TIMEOUT_MS` (`45000`), and communicate temporary AI rate-limit status to users.

### Playbook 4 — Firebase Authentication or Firestore `PERMISSION_DENIED` Errors
1. `auth/unauthorized-domain`: Add active hostname to **Firebase Console (`protean-cairn-24flp`) → Authentication → Authorized Domains**.
2. `auth/popup-blocked`: Instruct user to allow browser popups for the VIJAYAAP domain.
3. `PERMISSION_DENIED` on Firestore write: Confirm user's email is verified (`email_verified == true`), confirm `/admins/{uid}` exists for Admin actions, and verify payload satisfies `firestore.rules` bounds. **Never disable or loosen `firestore.rules` as a workaround.**

### Playbook 5 — PDF, Excel, or CSV Export Failure
1. Test directly: `curl -I https://<DOMAIN>/api/v1/export/brief.pdf?districtId=visakhapatnam` and `workbook.xlsx?region=All`.
2. Confirm `429` export rate limit (`30` req / 15 min) was not exceeded during bulk testing.
3. Inspect memory headroom (`ap_econ_memory_heap_used_bytes`) for large concurrent `.xlsx` / Cabinet Dossier generations.

### Playbook 6 — Suspected Secret Exposure (`SEV-1`)
1. Immediately revoke and rotate `GEMINI_API_KEY` in Google AI Studio / Cloud Console and update Secret Manager.
2. Audit `dist/` bundle and repository history to confirm zero credentials were committed.
3. Review Cloud Run access logs and Gemini usage spikes during the exposure window and file a post-incident report.

---

## 3. Incident Response Checklist
- [ ] Classify severity (`SEV-1` to `SEV-4`) and log UTC start time.
- [ ] Capture `/api/v1/ready`, `/api/v1/metrics`, and relevant Cloud Run log excerpts before restarting or rolling back.
- [ ] Apply targeted mitigation or Cloud Run traffic rollback.
- [ ] Confirm recovery via health/readiness probes and smoke tests.
- [ ] Record root cause, customer impact, and preventive action within 24 hours.
