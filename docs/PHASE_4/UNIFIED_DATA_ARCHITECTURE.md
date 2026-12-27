# Unified Data Architecture (Phase 4 — Workstream B)

## 1. Architecture & Data-Flow Diagram

```mermaid
flowchart LR
  Raw["Raw Sources (AP DES, Census, DAHD, SoI/APSAC)"] --> Ingest["Ingestion & Quality Engines (Phase 2 & 3)"]
  Ingest --> Contract["Canonical Types & Provenance Framework (src/data/unified/)"]
  Admin["Administrative ID Standard (state-ap, 26 districts, 13 historical)"] --> Service["UnifiedDataService"]
  Ind["Canonical Indicator Registry (18 Indicators)"] --> Service
  Contract --> Service
  Service --> API["Express /api/v1/* + Auth"]
  Service --> Workspaces["12 React Workspaces"]
```

## 2. Core Modules (`src/data/unified/`)
- [`canonicalTypes.ts`](../../src/data/unified/canonicalTypes.ts): 5-tier provenance (`OFFICIAL_VERIFIED`, `OFFICIAL_UNVERIFIED`, `ESTIMATED`, `ILLUSTRATIVE`, `MISSING`), canonical administrative & observation schemas.
- [`administrativeStandard.ts`](../../src/data/unified/administrativeStandard.ts): Single canonical ID system for AP (`state-ap`), 26 districts, 13 historical districts, and the `680` vs `679` mandal benchmark discrepancy.
- [`indicatorRegistry.ts`](../../src/data/unified/indicatorRegistry.ts): Central metadata & unit/period compatibility guards.
- [`provenanceFramework.ts`](../../src/data/unified/provenanceFramework.ts): Zod schema validation, missing-value (`null`) preservation, and non-promotion guards.
- [`unifiedDataService.ts`](../../src/data/unified/unifiedDataService.ts): Shared retrieval, filtering, versioning, quality summary, and API serialization.
