# VIJAYAAP — Chapter 10 Known Limitations

**Updated:** 2026-12-27  
**Baseline:** Phase 1–6 root application (`server.ts`, `src/`, `dist/`)

---

## 1. Environment, Git & RC 9.0.0 Scope Limitations
1. **No `.git/` Metadata in Container:** Branch `phase-6/corrective-implementation`, commit `10a57a619d4bdafff719088b253c733c58821983`, and PR #1 could not be inspected inside `/app/applet`.
2. **RC 9.0.0 Not Promoted to Root Production:** Per owner directive (Option 2), root `server.ts` / `src/App.tsx` remain the 12-workspace `/api/v1/*` Phase 1–6 application. Co-located `/ch6/`–`/ch9/` directories exist but `ch7/dist/` and `ch9/dist/` are not currently built.
3. **No Live Browser / Playwright Run:** `playwright` is not installed in `/app/applet/node_modules`; responsive layout checks (`1920×1080` through `390×844`) and Render live browser QA remain to be run separately by the owner.

## 2. Deployment, Runtime & Infrastructure Limitations
4. **`npm start` Fails on Node `v22.24.0`:** `package.json` `"start": "node server.ts"` throws `ERR_MODULE_NOT_FOUND` on extensionless imports (`src/ml/pcaKmeans`). Always use Docker (`CMD ["npx", "tsx", "server.ts"]`) for production runs.
5. **No Live Public Redeployment Executed:** Render (`https://vijayaap.onrender.com`) was not modified; Cloud Run resources were not provisioned.
6. **Ephemeral In-Memory State:** `AsyncJobManager` and `ModularDataIngestionPipeline` history reset on container restart.
7. **Single-Threaded CPU Spike on `/api/v1/ml/pipeline`:** Synchronous transductive ML compute takes ~`643 ms` per request.

## 3. Security & External Validation Limitations
8. **Live Firebase Interactive Auth `BLOCKED`:** Automated RS256 token & rules tests pass (`tests/api.test.ts`, `tests/firestore.rules.test.ts`), but live Google Sign-In popup validation in a browser against `protean-cairn-24flp` requires owner execution.
9. **Live Gemini Quota Soak Test `BLOCKED`:** All AI tests used mocks/offline fallback; live production Gemini synthesis, billing, and model availability (`gemini-helium`) require owner quota approval.
10. **Production CORS Retains `localhost:3000`:** `buildAllowedOrigins()` keeps `http://localhost:3000` and `http://127.0.0.1:3000` even when `NODE_ENV=production` (retained for `tests/api.test.ts` compatibility); tighten before strict government production cutover.
11. **Unauthenticated SSE `/api/v1/events/stream`:** Browser `EventSource` cannot send `Authorization: Bearer` headers; endpoint is rate-limited and returns non-PII job counters only.
12. **No Pre-Model Prompt-Injection Regex Guard on Root `/api/v1/ai/*`:** Root relies on Zod validation, `<user_question>` delimiters, system instructions, and post-hoc citation/numeric auditing.
13. **64 KB Body Limit on `/api/v1/data-quality/ingest`:** Protects against DoS but restricts inline CSV/XLSX JSON payloads to `<64 KB`.

## 4. Data, GIS & ML/AI Analytical Limitations
14. **Overall Live Root Data Quality Score `60.6 / 100` (`isOfficialCertification: false`):**
    - `25 / 26` district PCI formula mismatches (`populationLakhs` `497.99 Lakhs` ~2011 Census scale vs 2024–25 GDDP).
    - `680` reported mandals vs `679` official (`+1` discrepancy).
    - Bundled 2019 Cattle+Buffalo total (`14,072,700`) diverges from official DAHD 20th Census (`10,819,586`).
    - Uniform `NDDP/GDDP` ratio (`~0.900`, span `0.0002`) and back-casted 2019–2024 series.
    - `12 / 12` root `DATA_SOURCE_REGISTRY` entries lack raw files & SHA-256 checksums.
15. **External Official Data Unavailable:** Post-2022 26-district livestock microdata, official district CFMS fiscal actuals, and authoritative Survey of India / APSAC 26-district polygon shapefiles are unavailable.
16. **Small ML Sample (`N = 26`) & Synthetic Polygons:** ML models operate on 26 districts; `src/data/apGeoJson.ts` uses 8-vertex rings; RAG uses local BM25 + TF-IDF character 3-grams (no neural embeddings).
17. **No Validated `.pbix` File:** Power BI integration supplies JSON/CSV semantic feeds, DAX templates, and `.m` query script (no bundled `.pbix` or DirectQuery).
