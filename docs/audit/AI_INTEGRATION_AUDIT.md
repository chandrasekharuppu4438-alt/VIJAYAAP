# AI & Gemini Integration Audit

**Audited Files:** `/server.ts`, `/src/components/PolicyAiResearchModule.tsx`, `/metadata.json`, `/.env.example`  
**Live Runtime Verification:** Executed `POST /api/v1/ai/research` against live local Express server (`http://127.0.0.1:3000`).

---

## 1. Architecture & SDK Verification

| Audit Criterion | Status | Evidence |
| :--- | :--- | :--- |
| **Server-Side Execution Only** | **PASS** | `@google/genai` is imported solely in `server.ts:5`; zero client-side imports (`grep` verified). |
| **API Key Isolation** | **PASS** | Reads `process.env.GEMINI_API_KEY` on server (`server.ts:17`). Never sent to browser or exposed in `vite.config.ts`. |
| **SDK Usage Pattern** | **PASS** | Uses modern `ai.interactions.create()` (`server.ts:141`, `server.ts:199`) with `User-Agent: 'aistudio-build'` (`server.ts:25`), `store: false`, and `interaction.output_text` property access. |
| **Model Identifier Validity** | **PASS** | Uses `'gemini-helium'` (valid fast text model alias in current `@google/genai` registry). |
| **Live End-to-End Execution** | **PASS (Verified HTTP 200)** | Live test query *"Compare Visakhapatnam and Tirupati DEI and GDDP in 2 sentences."* returned `HTTP 200` with accurate grounded figures (`Visakhapatnam DEI 84.4, Rank #1, ₹128,400 Cr` vs `Tirupati DEI 81.2, Rank #3, ₹98,400 Cr`) and policy citations `[POL-IT-2024]`, `[POL-IND-2024]`. |
| **Empty Input Validation** | **PASS** | `POST /api/v1/ai/research` with `{"query":""}` returned `HTTP 400` (`{"error":"Please provide a valid economic research question."}`). |

---

## 2. Concrete Gaps & Technical Issues Identified

### 2.1 High Latency & Missing Request Timeout (High Priority)
- **Observed Live Latency**: `49.055 seconds` for a 2-sentence query (`thinking_level: 'low'` with a large full-state system prompt containing all 26 districts + policies).
- **Risk**: Neither `server.ts` nor `PolicyAiResearchModule.tsx` implements an `AbortController` timeout, retry with exponential backoff, or SSE streaming (`stream: true`). A slow upstream call can hit Cloud Run / reverse-proxy 30–60s HTTP timeouts and leave the user waiting with a static spinner.
- **Fix**: Switch `/api/v1/ai/research` to **SSE streaming** (`stream: true` on `ai.interactions.create`) or use `thinking_level: 'minimal'` for fast Q&A, plus enforce a 45s timeout and graceful abort handling.

### 2.2 Context-Stuffing vs True Retrieval-Augmented Generation (RAG)
- **Current Mechanism**: `buildGroundedContext()` (`server.ts:29–73`) concatenates all 26 district summaries, top/bottom 5 lists, livestock summary, and all 6 policy summaries directly into `system_instruction` on every request.
- **Assessment**: While this guarantees strong numeric grounding for small datasets, it is **in-prompt context injection**, NOT a vector RAG pipeline (Chapter 33). There is no PDF ingestion, chunking, `gemini-embedding-2` embedding generation, `pgvector` / Qdrant storage, or hybrid reranking.
- **Impact**: Cannot search full multi-hundred-page AP Economic Survey PDFs or official Government Orders (G.O.s) until a real RAG pipeline is built.

### 2.3 Citation Extraction Reliability (`server.ts:153–155`)
- **Existing Code**:
  ```ts
  const citations = AP_POLICIES.filter(
    (p) => answer.includes(p.id) || answer.toLowerCase().includes(p.category.toLowerCase())
  ).map((p) => `${p.id}: ${p.title}`);
  ```
- **Defect**: Substring matching on `p.category` (e.g., `"industrial development"` or `"renewable energy"`) can attach policy citations even when the model did not actually cite or rely on that policy document.
- **Fix**: Match strictly on explicit bracketed IDs (`[POL-...]`, `[DS-...]`) or return structured JSON (`response_format`) separating `answer`, `citedPolicyIds`, and `citedDatasets`.

### 2.4 Missing Input Schema Validation & Prompt Size Limits
- `query` has no maximum character length cap (bounded only by Express's `1mb` JSON body limit).
- `selectedDistrictId` is not validated against the canonical 26 district IDs.
- `language` (`'en' | 'te-en'`) and `reportType` are not validated against explicit allowlists (in `/api/v1/ai/report`, arbitrary `reportType` text is interpolated directly into the prompt — minor prompt-injection surface!).
- **Fix**: Validate all request bodies with **Zod** (`query: z.string().min(2).max(1500)`, `selectedDistrictId: z.enum(...)`, `language: z.enum(['en', 'te-en'])`, `reportType: z.enum([...])`).

### 2.5 Raw Upstream Error Forwarding (`server.ts:165–174`, `server.ts:214–216`)
- Upstream SDK `err.message` strings are returned verbatim to the browser client. While useful in dev, production should map status codes (`400`, `403`, `429`, `502`, `504`) to clean user-safe error messages and log full details server-side.

### 2.6 Bilingual Telugu–English Handling & Multi-Turn Memory
- **Telugu–English**: Currently relies on a system instruction prompt rule (`language === 'te-en'`). Functional for basic summaries, but not yet validated against an official Telugu economic terminology glossary (Chapter 35.6).
- **Single-Turn Only**: Each call to `/api/v1/ai/research` is stateless (`store: false`) and does not pass prior conversation turns from `PolicyAiResearchModule.tsx`, so follow-up pronouns (e.g., *"Which of those two has better irrigation?"*) lose prior turn context!

---

## 3. Verification Conclusion

The Gemini integration is **genuinely implemented, server-side, and verified working live**, with strong grounding on the current 26-district baseline. To reach enterprise readiness (Chapters 32–35 & 48), it requires Zod input validation, allowlisted `reportType`, SSE streaming / timeout controls, multi-turn history replay, strict citation verification, and a true `pgvector` document RAG pipeline for official AP Government PDFs.
