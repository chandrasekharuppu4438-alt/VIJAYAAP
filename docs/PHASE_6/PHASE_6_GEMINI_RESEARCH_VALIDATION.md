# VIJAYAAP — Phase 6 Gemini Research Assistant Validation (`P6-F04`)

**Endpoint:** `POST /api/v1/phase6/research-packet` (`requireFirebaseAuth` + Zod)

## 1. Grounding & Safety Controls
- **No-Evidence Gate:** Unmatched queries (e.g. `"quantum teleportation on mars"`) return `evidenceStatus: 'no_evidence'`, `aiStatus: 'no_evidence'`, `retrievedFacts: []`, and `missingDataWarning` without invoking Gemini.
- **Word-Boundary Sector Matching:** Uses `/\bport\b/` etc. so unrelated words (`teleportation`) do not trigger false sector matches.
- **Prompt-Injection Filtering:** Neutralizes injection directives (`ignore previous instructions`, `disregard all`, `system:`, `assistant:`, `role:`, `<script`, `</?system>`) with `[FILTERED]` and instructs Gemini to treat retrieved records as untrusted data.
- **Server-Side Gemini & Fallback:** Calls `aiClientFactory()` (`@google/genai`) with `aiTimeoutMs` timeout and Zod-validated structured JSON (`verifiedFacts`, `derivedCalculations`, `interpretations`, `recommendations`, `missingInformation`); gracefully returns `aiStatus: 'evidence_only_fallback'` when `GEMINI_API_KEY` is absent or upstream fails.
