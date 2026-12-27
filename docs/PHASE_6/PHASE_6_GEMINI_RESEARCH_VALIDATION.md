# VIJAYAAP — Phase 6 Gemini Research Assistant Validation

**Branch:** `phase-6/corrective-implementation`  
**Files:** `server.ts`, `src/phase6/economicIntelligenceCore.ts`, `src/phase6/phase6Types.ts`, `src/components/phase6/Phase6ResearchPanel.tsx`

## 1. Citation & Grounding Validation
- **Exact Citation Verification (`validateGeminiSynthesisCitations`):** Every `[REC-...]` ID returned by Gemini is validated against `retrievedFacts.map(f => f.recordId)`.
  - Any `verifiedFacts` entry lacking a valid `recordId` or citing a fabricated `[REC-...]` ID is rejected and removed.
  - Fabricated `[REC-...]` tokens in `derivedCalculations`, `interpretations`, `recommendations`, or `missingInformation` are replaced with `[UNSUPPORTED_CITATION_REMOVED]`.
  - Sets `citationValidationStatus: 'verified' | 'filtered_unsupported'` and `rejectedCitationCount`.
- **Explicit `no_evidence` State:** Unmatched queries return `evidenceStatus: 'no_evidence'`, `aiStatus: 'no_evidence'`, `retrievedFacts: []`, and `missingDataWarning` without invoking Gemini.
- **Prompt-Injection & Key Security:** Strips injection directives (`[FILTERED]`), keeps `GEMINI_API_KEY` strictly server-side (`SECRET_MATCHES:0` in `dist/assets/*.js`), and degrades gracefully to `evidence_only_fallback` when Gemini is unavailable or fails.
