# Canonical Indicator Registry

Defined in [`src/data/unified/indicatorRegistry.ts`](../../src/data/unified/indicatorRegistry.ts) (`CANONICAL_INDICATOR_REGISTRY`, 18 indicators):

- **Economic:** `IND-ECON-GDDP-CUR`, `IND-ECON-GDDP-CON`, `IND-ECON-NDDP-CUR`, `IND-ECON-PCI`, `IND-ECON-DEI`
- **Population & Employment:** `IND-POP-TOTAL`, `IND-EMP-WPR-PCT`
- **Agriculture & Livestock:** `IND-AGRI-GVA-SHARE`, `IND-LIVE-CATTLE-13`, `IND-LIVE-BUFFALO-13`, `IND-LIVE-26-DISAGG` (`MISSING`)
- **Infrastructure & Investment:** `IND-INFRA-ACCESSIBILITY`, `IND-INFRA-ROAD-NETWORK` (`MISSING`), `IND-INV-INDUSTRY-SHARE`
- **Fiscal & Expenditure:** `IND-FISC-CAPEX-ALLOC`, `IND-FISC-REVENUE-RATIO`
- **GIS & Scenarios:** `IND-GIS-BOUNDARY-QUALITY`, `IND-FORE-2047-GDDP`

`assertUnitsCompatible` and `assertPeriodsCompatible` prevent silent mixing of incompatible units or reference periods.
