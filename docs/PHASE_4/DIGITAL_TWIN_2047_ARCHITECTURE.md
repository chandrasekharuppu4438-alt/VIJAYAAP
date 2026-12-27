# Phase 4 — Workstream G: Digital Twin 2047 Architecture

- **Core Governance Engine:** [`src/data/unified/digitalTwin2047.ts`](../../src/data/unified/digitalTwin2047.ts)
- **Existing Aggregate Engines Preserved:** `simulateDistrictDigitalTwin` (`src/utils/analytics.ts`) and `simulateSwarnaAndhra2047` (`src/utils/vision2047Engine.ts`)
- **UI Integration:** [`src/components/twin/DigitalTwinGovernancePanel.tsx`](../../src/components/twin/DigitalTwinGovernancePanel.tsx) embedded in [`src/components/DigitalTwinModule.tsx`](../../src/components/DigitalTwinModule.tsx) alongside `SpatialContextStrip` (`workspaceFocus="digital-twin"`).
