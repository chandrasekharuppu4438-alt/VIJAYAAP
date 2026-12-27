# Administrative Geography Hierarchy — Phase 3 Stage 4

**Files:** `src/gis/administrativeTypes.ts`, `src/gis/administrativeHierarchy.ts`

## Hierarchy Model
- **Levels:** `state` → `district` → `mandal` → `village`
- **Parent-Child Rules:** Enforced by `AdministrativeHierarchyIndex.validateHierarchy()` (`ORPHAN_PARENT`, `INVALID_PARENT_LEVEL`, `DUPLICATE_ADMIN_ID`).
- **Current Verified Coverage:**
  - `state`: **1** (`state-ap`: Andhra Pradesh, `pending_validation`, G.O.Ms.No. 165–192)
  - `district`: **26 / 26** (`pending_validation`, `ILLUSTRATIVE` 8-vertex rings)
  - `mandal`: **0 / 679** official mandal records (`missingMandalRecords: 679`; baseline district mandal sum is `680` vs `679` official)
  - `village`: **0** records (no fabricated mandal or village records)
