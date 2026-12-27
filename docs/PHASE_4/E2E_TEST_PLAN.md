# Phase 4 — Workstream K: End-to-End Test Plan

## 1. Test Layers
- **Unit Tests:** Pure TypeScript ML, GIS, Unified Data Architecture, Digital Twin, Investment, and BI engines (`vitest run`).
- **Full-Stack HTTP API Integration Tests:** Express `createApp` + `supertest` exercising public, authenticated, and Admin endpoints, binary PDF/XLSX exports, rate limiting, and Zod validation (`tests/api.test.ts`, `tests/gisApi.test.ts`, `tests/gisEndToEnd.test.ts`, `tests/phase4SecurityRemediation.test.ts`, `tests/phase4SecurityAudit.test.ts`, `tests/workstreamKE2E.test.ts`).
- **Browser Automation (Playwright / Headless Edge):** Planned for login screen, Google OAuth, 12-workspace DOM rendering, and desktop/mobile viewport checks.
