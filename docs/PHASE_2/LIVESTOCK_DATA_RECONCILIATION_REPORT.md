# Livestock Data Reconciliation Report — Phase 2

- **Geography Discipline:** `HISTORICAL_LIVESTOCK_13` (`src/data/apSupplemental.ts`) strictly preserves the 13 original pre-2022 districts without artificial disaggregation into 26 districts.
- **Bundled Baseline Totals:**
  - `2007`: Cattle `6,102,000` + Buffalo `9,498,500` = `15,600,500` (`97.38` head/km²)
  - `2019`: Cattle `5,644,500` + Buffalo `8,428,200` = `14,072,700` (`87.84` head/km²; 12-yr CAGR `-0.86%`)
- **Official DAHD 20th Livestock Census (2019) State Totals (Verified via `dahd.nic.in` / `pib.gov.in`):**
  - Cattle: `4,600,087` (`4.60M`)
  - Buffaloes: `6,219,499` (`6.22M`)
  - Combined Cattle + Buffalo: `10,819,586` (`10.82M`)
  - Sheep: `17,626,971` | Goats: `5,522,133`
- **Status:** Bundled `HISTORICAL_LIVESTOCK_13` remains classified as `ILLUSTRATIVE` until district-wise 13-district DAHD PDF/CSV tables are ingested.
