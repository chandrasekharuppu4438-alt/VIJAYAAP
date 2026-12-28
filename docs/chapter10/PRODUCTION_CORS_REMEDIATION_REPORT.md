# VIJAYAAP v10.0.0 — Production CORS Remediation Report

- **Modified Files:** `server.ts`, `tests/api.test.ts`
- **Gates G3 & G4 (Production CORS Fixed & Tested):** `PASS`
- **Deployed to Render:** **No** (local workspace fix only; pending owner approval & deploy)

---

## 1. Previous Behaviour

In `server.ts` (line 570), `buildAllowedOrigins()` unconditionally initialized the allowed origins list with `http://localhost:3000` and `http://127.0.0.1:3000` even when `NODE_ENV=production`. It also did not reject wildcard (`*`), insecure `http:` entries, or loopback hostnames passed via `APP_URL` / `CORS_ALLOWED_ORIGINS` in production.

Live probe evidence confirmed the currently deployed Render service (`https://vijayaap.onrender.com`) still exhibits the previous behaviour: requesting `GET /api/v1/health` with `Origin: http://localhost:3000` returned `access-control-allow-origin: http://localhost:3000`.

## 2. Remediation Implemented

Applied the smallest safe change in `server.ts`:

1. Added optional `appUrl?: string` and `corsAllowedOrigins?: string` fields to `CreateAppOptions` (defaulting to `process.env.APP_URL` and `process.env.CORS_ALLOWED_ORIGINS`).
2. Added `parseSafeOrigin(raw, isProdEnv)` to validate origins safely:
   - Rejects empty strings, `MY_APP_URL`, wildcard `*`, and malformed URLs in all environments.
   - In **production**, allows **only `https:` origins** and explicitly blocks `localhost`, `127.0.0.1`, and `[::1]`.
   - In **development**, allows `http:` and `https:` origins.
3. Exported `buildAllowedOrigins(options)` so:
   - **Development** automatically includes `http://localhost:3000` and `http://127.0.0.1:3000`, preserving existing local workflows.
   - **Production** starts with an **empty** set and trusts only validated HTTPS origins from `APP_URL` and `CORS_ALLOWED_ORIGINS`.
4. Passed `{ isProdEnv, appUrl: options.appUrl, corsAllowedOrigins: options.corsAllowedOrigins }` inside `createApp(options)`.
5. Preserved same-origin/no-`Origin` request handling (`if (!origin || allowedOrigins.has(origin))`), explicit `methods: ['GET', 'POST', 'OPTIONS']`, `allowedHeaders: ['Content-Type', 'Authorization']`, no wildcard `*`, and unchanged authentication checks.

## 3. Automated & Live Verification Results

Updated `tests/api.test.ts` (lines 373–450) and also probed the live local production server (`./node_modules/.bin/tsx server.ts`, `NODE_ENV=production`, `APP_URL=https://vijayaap.onrender.com`, `CORS_ALLOWED_ORIGINS=https://portal.ap.gov.in`):

| # | Scenario | Expected | Unit Test | Live Prod Server |
| :---: | :--- | :--- | :---: | :---: |
| 1 | `http://localhost:3000` in development | Accepted | `PASS` | N/A |
| 2 | `http://127.0.0.1:3000` in development | Accepted | `PASS` | N/A |
| 3 | Configured `APP_URL` (`https://vijayaap.onrender.com`) in production | Accepted | `PASS` | `PASS` |
| 4 | Extra configured HTTPS origin (`https://portal.ap.gov.in`) in production | Accepted | `PASS` | `PASS` |
| 5 | `http://localhost:3000` in production (even if passed in env) | Rejected (no ACAO header) | `PASS` | `PASS` |
| 6 | `http://127.0.0.1:3000` in production | Rejected (no ACAO header) | `PASS` | `PASS` |
| 7 | Untrusted external origin (`https://untrusted.attacker.example`) & `*` / `http://insecure.example.com` | Rejected (no ACAO header) | `PASS` | `PASS` |
| 8 | Requests without an `Origin` header (same-origin / health probes) | Allowed (`200`), no ACAO | `PASS` | `PASS` |
| 9 | Unauthenticated `POST /api/v1/ai/research` with allowed Origin | Blocked (`401`) | `PASS` | N/A (tested without Origin → `401`) |

## 4. Operational Requirement Before Deploying

Ensure Render Dashboard environment variables include:
- `NODE_ENV=production`
- `REQUIRE_API_AUTH=true`
- `APP_URL=https://vijayaap.onrender.com`
- `CORS_ALLOWED_ORIGINS=<comma-separated additional HTTPS origins, if any>`
