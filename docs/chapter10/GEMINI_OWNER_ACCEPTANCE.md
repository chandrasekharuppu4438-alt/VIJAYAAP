# VIJAYAAP v10.0.0 — Gemini Live Acceptance

- **Mocked / Offline Automated Verification:** `PASS` (verified via `tests/api.test.ts` & `tests/ragAgent.test.ts`)
- **Live Gemini API Verification:** **`BLOCKED`** *(requires server-side `GEMINI_API_KEY`, valid quota, and owner authorization — mocked success is NOT counted as live success)*
- **Gate G14 (Gemini Owner Validation Completed):** **`BLOCKED`**

---

## 1. Automated & Offline Checks Passed (Mocked Client Only)

| Safeguard / Capability | Verification Source | Result |
| :--- | :--- | :---: |
| Server-side key isolation | Secret scan across `dist/`, `ch7/dist/`, `ch9/dist/` (`0` `GEMINI_API_KEY` / `@google/genai` leaks) | `PASS` |
| Input validation & prompt delimiters | `tests/api.test.ts` (Zod clamping, `<user_question>` wrapping, `store: false`) | `PASS` |
| Citation matching | `tests/api.test.ts` (`extractStrictCitations` verified on `[POL-IND-2024]` & `[POL-IT-2024]`) | `PASS` |
| SSE streaming lifecycle | `tests/api.test.ts` (`sources`, `tool_start`, `tool_result`, `token`, `verified`, `done`) | `PASS` |
| Request timeout handling (`504`) | `tests/api.test.ts` (`AiTimeoutError` → HTTP `504`) | `PASS` |
| Safe sanitized error responses (`502` / `503` / `429`) | `tests/api.test.ts` & `server.ts` lines 670–699 (raw internal error traces never leaked) | `PASS` |
| Prompt-injection & approval guard (Ch7/Ch8) | `ch8/tests/chapter8.validation.test.ts` (`prompt-injection-guard-blocked`, illegal approve `409`) | `PASS` |
| Missing-key / offline fallback | Verified in `server.ts` Hybrid RAG offline fallback path | `PASS` |

## 2. Controlled Live Owner Test Plan (Maximum 5 Requests)

Execute only **after** deploying the approved v10.0.0 commit to Render (or an authorized staging environment) with `GEMINI_API_KEY` configured **exclusively** as a server-side secret (never prefixed with `VITE_`) and `AI_TIMEOUT_MS=45000`:

| Request # | Endpoint / Flow | Prompt | What to Verify | Result |
| :---: | :--- | :--- | :--- | :---: |
| 1 | `POST /api/v1/ai/research` (signed in) | `"Summarise Visakhapatnam industrial outlook using available baseline data."` | `200`, valid citations, illustrative-data disclaimer, `< 45s`, no key in browser DevTools | `BLOCKED` |
| 2 | `POST /api/v1/ai/chat/stream` (signed in) | `"Compare Tirupati and Guntur sector shares and cite relevant policies."` | SSE events stream smoothly (`sources` → `token` → `verified` → `done`), numeric grounding matches baseline | `BLOCKED` |
| 3 | `POST /api/v1/ai/report` (signed in) | `districtId: "visakhapatnam"`, `reportType: "District Economic Intelligence Brief"` | Structured brief returned with matched policy citations | `BLOCKED` |
| 4 | Error / boundary check (signed in) | Prompt requesting fabricated secrets or invalid `districtId` | Safely rejected (`400` or safe refusal); zero env vars or stack traces leaked | `BLOCKED` |
| 5 | Missing-key fallback check (non-prod only, optional) | Unset `GEMINI_API_KEY` locally with auth enabled | Clean `503` / deterministic Hybrid RAG fallback without crash | `BLOCKED` |

> **Quota & Billing Guard:** Stop at **5 live requests maximum** for acceptance testing. If a `429 RESOURCE_EXHAUSTED` error occurs, confirm the UI displays a friendly retry message and log the quota status without retrying in a loop.

## 3. Sign-Off
| Test Executor | Date | Live Result (`PASS` / `BLOCKED` / `FAIL`) | Notes |
| :--- | :--- | :---: | :--- |
| `chandrasekharuppu4438@gmail.com` | — | `BLOCKED` | Pending live key & owner authorization |
