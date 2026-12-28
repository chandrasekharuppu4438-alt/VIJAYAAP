# VIJAYAAP — Chapter 6 State & District Fiscal Intelligence Report

- **Document ID**: `VIJAYAAP-CH6-FDR-004`
- **Snapshot Version**: `v6.0.0`
- **Authoritative Sources**: Andhra Pradesh State Budget Documents (`apfinance.gov.in`), CAG Audit Reports, and PRS Legislative Research Budget Analyses 2024–25 (`ch6/data/raw/prs_ap_budget_2024_25.html`, SHA-256 `9aaed49562819b70`) and 2025–26 (`ch6/data/raw/prs_ap_budget_2025_26.html`, SHA-256 `c419ee73bd4a43ab`).
- **Strict Geographic Honesty Rule**: Audited Andhra Pradesh fiscal data are published at the **State / Department / Demand** level. **Audited 26-district treasury disbursements (CFMS) are unavailable openly and remain `null` across all 26 districts** (`ch6/data/derived/district_fiscal_availability.json`).

---

## 1. Verified State Fiscal Headline Series (FY 2022–23 Actuals to FY 2025–26 BE)

Programmatically parsed into `ch6/data/cleaned/ap_state_fiscal_headline_2022_2026.json` (All rupee figures in **INR Crore** unless noted):

| Fiscal Item | FY 2022–23 Actuals | FY 2023–24 Actuals / RE | FY 2024–25 BE | FY 2024–25 RE | FY 2025–26 BE |
| :--- | ---: | ---: | ---: | ---: | ---: |
| **GSDP (Current Prices, Lakh Cr)** | 13.18 | 14.22 | 16.41 | 16.06 | 18.30 |
| **Total Expenditure** | 2,25,842 | 2,53,557 | 2,94,427 | 2,74,608 | 3,22,359 |
| (-) Repayment of Debt | 15,570 | 17,046 | 24,499 | 25,190 | 24,430 |
| **Net Expenditure (E)** | **2,10,272** | **2,36,511** | **2,69,928** | **2,49,418** | **2,97,929** |
| — Revenue Expenditure | 2,01,256 | 2,12,450 | 2,35,917 | *Not in summary HTML* | *Not in summary HTML* |
| — Capital Outlay | **7,244** | **23,330** | **32,713** | *Not in summary HTML* | *Not in summary HTML* |
| — Loans & Advances by State | 1,773 | 731 | 1,298 | *Not in summary HTML* | *Not in summary HTML* |
| **Total Receipts** | 2,25,749 | 2,50,000 | 2,92,629 | 2,73,408 | 3,21,659 |
| (-) Borrowings | 67,985 | 76,209 | 91,443 | 97,352 | 1,03,657 |
| **Net Receipts (R)** | **1,57,764** | **1,73,791** | **2,01,186** | **1,76,056** | **2,18,002** |
| **Fiscal Deficit (E − R)** | **52,508** | **62,720** | **68,743** | **73,362** | **79,927** |
| **Fiscal Deficit (% of GSDP)** | **4.0%** | **4.4%** | **4.2%** | **4.6%** | **4.4%** |
| **Revenue Deficit** | **43,487** | **38,683** | **34,743** | **48,311** | **33,186** |
| **Revenue Deficit (% of GSDP)** | **3.3%** | **2.7%** | **2.1%** | **3.0%** | **1.8%** |
| **Primary Deficit** | 27,016 | 33,238 | 39,947 | *Pending* | *Pending* |
| **Pension (Committed)** | 22,584 | 21,696 | 21,808 | *Pending* | *Pending* |
| **Interest Payments (Committed)** | 25,492 | 29,481 | 28,796 | *Pending* | *Pending* |
| **Salaries (Committed)** | *NA in Budget/PRS* | *NA in Budget/PRS* | *NA in Budget/PRS* | *NA* | *NA* |

---

## 2. Revenue Receipts & State Own-Tax Breakdown (`ch6/data/cleaned/ap_state_revenue_heads_2022_2025.json`)

| Revenue / Tax Head (INR Crore) | FY 2022–23 Actuals | FY 2023–24 BE | FY 2023–24 RE | FY 2024–25 BE |
| :--- | ---: | ---: | ---: | ---: |
| **State's Own Tax Revenue** | 78,026 | 1,02,599 | 85,922 | 1,09,789 |
| **State's Own Non-Tax Revenue** | 5,417 | 15,400 | 7,432 | 10,576 |
| **Share in Central Taxes** | 38,177 | 41,391 | 45,711 | 50,475 |
| **Grants-in-Aid from Centre** | 36,149 | 46,835 | 34,702 | 30,334 |
| **Total Revenue Receipts** | **1,57,768** | **2,06,224** | **1,73,767** | **2,01,174** |
| — *State GST (SGST)* | 27,981 | 34,249 | 31,130 | 37,489 |
| — *State Excise* | 14,798 | 18,000 | 15,998 | 25,597 |
| — *Sales Tax / VAT* | 8,004 | 25,402 | 18,475 | 24,500 |
| — *Stamp Duty & Registration* | 8,022 | 12,000 | 9,542 | 13,500 |
| — *Taxes on Vehicles* | 4,320 | 7,000 | 4,557 | 5,203 |
| — *Electricity Taxes & Duties* | 4,243 | 5,096 | 5,528 | 2,648 |
| — *Land Revenue* | 110 | 58 | 52 | 58 |

---

## 3. Sectoral Expenditure & Flagship Scheme Allocations (`ch6/data/cleaned/ap_state_sectoral_allocations_2022_2025.json`)

| Sector | FY 2022–23 Actuals (Cr) | FY 2023–24 RE (Cr) | FY 2024–25 BE (Cr) | Share of Net Exp (24–25 BE) | Verified Scheme / Capital Provisions |
| :--- | ---: | ---: | ---: | ---: | :--- |
| **Welfare of SC, ST, OBC & Minorities** | 22,531 | 36,185 | **47,277** | 17.51% | NTR Bharosa Pension Scheme (₹4,407 Cr sub-head) |
| **Education, Sports, Arts & Culture** | 26,158 | 31,400 | **33,111** | 12.27% | Samagra Shiksha Abhiyan (₹3,507 Cr); *Talliki Vandanam* ₹15,000/child announced in 2025–26 |
| **Health & Family Welfare** | 11,488 | 15,106 | **18,732** | 6.94% | Dr. NTR Vaidya Seva Trust (₹4,000 Cr) |
| **Rural Development** | 12,194 | 14,147 | **15,899** | 5.89% | Rural Employment / MGNREGS state share (₹4,415 Cr) |
| **Irrigation & Flood Control** | 5,053 | 6,802 | **15,237** | 5.64% | **Polavaram Project (₹5,449 Cr)** (+124% YoY vs RE) |
| **Agriculture & Allied Activities** | 11,272 | 10,022 | **12,514** | 4.64% | Annadata Sukhibhava (₹1,000 Cr); PM Fasal Bima Yojana (₹1,023 Cr) |
| **Social Welfare & Nutrition** | 13,401 | 5,957 | **11,899** | 4.41% | Rice Subsidy (₹2,345 Cr) |
| **Urban Development** | 6,185 | 8,633 | **11,168** | 4.14% | **Amaravati Capital City (₹3,000 Cr)** + APCRDA (₹1,054 Cr) |
| **Transport** | 5,083 | 6,105 | **8,035** | 2.98% | Capital Outlay on Roads & Bridges (₹1,942 Cr) |
| **Police** | 6,622 | 7,248 | **7,874** | 2.92% | District Police Force (₹4,495 Cr) |

---

## 4. Fiscal Sustainability & Risk Diagnostics

1. **Persistent FRBM Threshold Breach**: Central FRBM norms cap state fiscal deficits at **3.5% of GSDP** (including 0.5% tied to power-sector reforms). Andhra Pradesh recorded **4.0%** (`2022–23 Actuals`), **4.4%** (`2023–24 Actuals`), **4.6%** (`2024–25 RE`, breaching by **+1.1 pp**), and targets **4.4%** in `2025–26 BE` (**+0.9 pp** above norm).
2. **Revenue Deficit Compression Risk**: Revenue deficit peaked at **3.3% of GSDP** in 2022–23 (`₹43,487 Cr`) and spiked back to **3.0%** in `2024–25 RE` (`₹48,311 Cr`) when revenue receipts fell 12% short of budget estimates. Narrowing it to **1.8%** (`₹33,186 Cr`) in 2025–26 BE requires a sharp **+24%** rebound in net receipts.
3. **Committed Expenditure Pressure (Excluding Unreported Salaries)**: Interest payments + pensions alone absorbed **30.47%** (`2022–23`) and **29.45%** (`2023–24 RE`) of total revenue receipts (`16.97%` interest alone in 2023–24). Because salaries are marked `NA` in PRS/Budget committed-expenditure summaries, true total committed spending is substantially higher.
4. **Capital Outlay Execution Volatility**: Between **2017–18 and 2022–23**, Andhra Pradesh realized only **51%** of budgeted capital outlay (falling to `₹7,244 Cr` actual — just **3.45%** of net expenditure — in 2022–23 against `₹30,678 Cr` budgeted). Sustaining the budgeted `12.12%` capex share (`₹32,713 Cr` in 2024–25 BE) is critical for infrastructure-led Vision 2047 growth.
5. **Off-Budget Liability Exposure**: Per **CAG (2023)**, off-budget borrowings serviced from the state budget via State PSUs stood at **₹1,18,394 Crore** as on **31 March 2022**, elevating effective liabilities beyond headline budgetary debt (~33%–36% of GSDP).

---

## 5. Distinction Between Statewide Figures and District-Level Availability

- **Verified Statewide Only**: All figures in Sections 1–4 are **State of Andhra Pradesh** consolidated budget totals.
- **Spatially Identifiable State Projects (Non-Exhaustive)**: Only major named capital provisions (`Polavaram ₹5,449 Cr` spanning Eluru/East Godavari/ASR; `Amaravati ₹3,000 Cr + APCRDA ₹1,054 Cr` in Guntur/NTR) carry geographic attribution.
- **District Treasury Disbursals Unavailable (`null`)**: Audited 26-district treasury receipts, district-wise capital outlay actuals, and scheme beneficiary disbursals require internal **AP CFMS (`cfms.ap.gov.in`)** exports. Chapter 6 strictly records `auditedDistrictRevenueCr: null`, `auditedDistrictCapexCr: null`, and `auditedDistrictSchemeSpendCr: null` for all 26 districts.
