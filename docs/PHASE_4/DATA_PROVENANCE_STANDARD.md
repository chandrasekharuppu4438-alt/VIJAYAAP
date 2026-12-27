# Data Provenance Standard

Enforced by [`src/data/unified/provenanceFramework.ts`](../../src/data/unified/provenanceFramework.ts):

1. `OFFICIAL_VERIFIED`: Authoritative government data independently validated (`validationStatus === 'validated'`, never back-casted or simulated).
2. `OFFICIAL_UNVERIFIED`: Government-published data pending independent validation.
3. `ESTIMATED`: Modeled, derived, or proxy indicators (e.g., straight-line accessibility, 2047 simulations).
4. `ILLUSTRATIVE`: Analytical baseline / synthetic geometries (e.g., 8-vertex district rings).
5. `MISSING`: Unavailable observations (`value: null`, never coerced to `0`).
