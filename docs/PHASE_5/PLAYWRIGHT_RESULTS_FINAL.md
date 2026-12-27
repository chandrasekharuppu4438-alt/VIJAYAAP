# VIJAYAAP — Playwright Results Final Report

**Configuration:** `playwright.config.ts` (`testMatch: /.*\.pw\.ts$/`, `http://127.0.0.1:4199`)  
**Suite:** `tests/e2e/browserSmoke.pw.ts`

## 1. Executed Command & Result
- **Command:** `npx playwright test --reporter=list`
- **Exit Code:** `0`
- **Result:** `1 passed (14.0s)` (`7.5s` test execution)
- **Checks Verified:** Startup, Sign-In button visibility, all 12 workspace clicks & non-empty `<main>` rendering, Recharts `svg.recharts-surface`, Leaflet `.leaflet-container`, BI export button, `1280x800` + `390x844` viewports, `0` uncaught `pageerror`s.
