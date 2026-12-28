# VIJAYAAP — Chapter 10 AI & Gemini Reliability Report

**Audited Modules:** `/src/ai/ragEngine.ts`, `/src/ai/agentTools.ts` (`16` deterministic tools), `/src/ai/orchestrator.ts`, `/server.ts` (`/api/v1/rag/search`, `/api/v1/ai/*`)  
**Live Gemini API Quota Testing Status:** **`BLOCKED`** (no approved live production Gemini quota/key smoke test executed in this pass)

---

## 1. Architecture & Grounding Controls Verified in Code

| Control | Implementation File | Verified Behavior |
| :--- | :--- | :--- |
| **Server-Side API Key Only** | `server.ts:527–536` | Reads `process.env.GEMINI_API_KEY` solely on the backend; throws `GEMINI_API_KEY_MISSING` when unset. Zero occurrences of `GEMINI_API_KEY` in `dist/assets/*.js` |
| **Modern Interactions API Usage** | `server.ts` (`ai.interactions.create`) | Uses model `gemini-helium`, `thinking_level: 'low'`, `store: false` (no server-side prompt persistence) |
| **Request Timeouts** | `server.ts:538–550` (`withTimeout`) | Default `45,000 ms` (`AI_TIMEOUT_MS`), mapped safely to HTTP `504` (`AiTimeoutError`) |
| **Sanitized Error Mapping** | `server.ts:641–681` (`mapAiErrorToSafeResponse`) | Translates `429`/`RESOURCE_EXHAUSTED` → `429`, invalid credentials/`PERMISSION_DENIED` → `503`, timeouts → `504`, unknown SDK traces → generic `502` |
| **Hybrid RAG Retrieval** | `src/ai/ragEngine.ts` | Combines BM25 lexical scoring + local TF-IDF unigram/character 3-gram cosine similarity + domain synonyms (**not** neural embeddings/pgvector) |
| **Deterministic Agent Tooling** | `src/ai/agentTools.ts` | Verified **`16`** deterministic analytical tools (including `simulate_water_irrigation_basin`), each Zod-validated |
| **Citation & Numeric Grounding Audit** | `src/ai/orchestrator.ts:108–189` | Flags fabricated `POL-*` tags (`invalidPolicyMentions`) and checks numeric tokens against retrieved RAG chunks + tool JSON outputs; emits `groundingStatus: 'verified' \| 'caution'` |
| **Prompt-Injection Delimiting** | `server.ts:1105, 1113`, `orchestrator.ts:228` | Wraps user queries in `<user_question>...</user_question>` and instructs model to treat user text & excerpts as untrusted data |
| **Graceful Offline Fallback (Restored)** | `server.ts` (`POST /api/v1/ai/chat/stream`) | When `GEMINI_API_KEY_MISSING` occurs on SSE chat stream, returns deterministic Hybrid RAG excerpts with explicit `VIJAYAAP Offline Grounded Brief` label and `SOI/APSAC` / data-limitation disclosures |

---

## 2. Executed Verification Evidence (Mock / Deterministic Only)

- `tests/ragAgent.test.ts`: **`8 / 8` PASS** (hybrid BM25+TF-IDF retrieval, deterministic tool validation, citation audit).
- `tests/vijayaapDelivery.test.ts`: **`6 / 6` PASS** (100% grounding on verified Visakhapatnam metrics; flags fabricated `999999` and `77.7`; streaming tool-call accumulation; offline Hybrid RAG fallback on missing key).
- `tests/api.test.ts`: **`10 / 10` PASS** (Zod validation, `<user_question>` wrapping, strict `POL-*` citation extraction, `504` timeout, sanitized `502` without secret trace leakage, `429` AI rate limiting).
- **Live Gemini Synthesis & Quota Soak Test:** **`BLOCKED`** — not executed because no approved production quota budget or live interactive credential check was authorized in this Chapter 10 run. **Mock test passes do not constitute live Gemini model acceptance.**

---

## 3. Identified Limitations & Pre-Production Requirements

1. **Local Lexical/TF-IDF Vector Scoring:** `src/ai/ragEngine.ts` uses unigrams + character 3-grams, not neural vector embeddings (`gemini-embedding`, `pgvector`, Qdrant).
2. **No Automatic Retry/Backoff Wrapper:** `server.ts` does not retry transient `429`/`503` Gemini calls; callers receive sanitized `429`/`502`/`503` responses immediately (bounded retry recommended only after live quota approval).
3. **Model Alias Review:** `server.ts` specifies `gemini-helium` — confirm model availability and billing quotas in the target GCP project before live cutover.
4. **Root `POST /api/v1/ai/research` & `/report` Missing Pre-Model Regex Guard:** Unlike `/ch9/server/v2Router.ts`, root `server.ts` relies on Zod bounds + `<user_question>` delimiters + system instruction + post-hoc citation audit rather than pre-model prompt-injection blocking.
