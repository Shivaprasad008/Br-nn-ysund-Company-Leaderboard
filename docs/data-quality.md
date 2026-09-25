# Data Quality & Validation Framework

## 1. Quality Philosophy

Official government registers contain real-world irregularities: foreign currency reporting, stub accounting periods, holding companies without active revenue, and pending filings.

Rather than silently dropping or naively coercing these records, the **Norway Company Revenue Leaderboard** categorizes every record into one of four unambiguous data quality statuses with traceable audit flags.

---

## 2. Four Quality Classifications

### 1. `VALID` (Emerald Badge)
- **Criteria**:
  - Valid 9-digit Norwegian organization number.
  - Active company registered in Enhetsregisteret (not bankrupt, not in liquidation).
  - Annual report filed with Regnskapsregisteret for an identifiable financial year.
  - Operating revenue is present, non-negative, and reported in standard NOK.
  - Accounting period length is standard (~330 to 380 days).

### 2. `UNCERTAIN` (Amber Badge)
- **Criteria**:
  - The record is authentic and verified, but contains a documented accounting anomaly:
    - **Foreign Currency**: Entity reports in USD, EUR, etc. (e.g. **Equinor ASA** reports in USD). Flag: `FOREIGN_CURRENCY_{CODE}`.
    - **Irregular Accounting Period**: Less than 330 days (stub period for incorporation/year change) or greater than 380 days. Flags: `SHORT_ACCOUNTING_PERIOD`, `LONG_ACCOUNTING_PERIOD`.
    - **Negative Revenue**: Exceptional accounting reversal or contract adjustment resulting in net negative operating revenue. Flag: `NEGATIVE_REVENUE`.
- **UI Treatment**:
  - Displayed on leaderboard with an amber warning badge and informative tooltip explaining the exact audit reason.

### 3. `MISSING` (Grey Badge)
- **Criteria**:
  - Entity exists legally in Enhetsregisteret, but Regnskapsregisteret returned HTTP 404 (no financial statements registered) or revenue fields are completely blank.
  - Common for newly formed companies, holding vehicles with zero operating sales, or entities exempt from public filing.
- **UI Treatment**:
  - Filtered from revenue-ranked leaderboards, but accessible via search and profile view for audit transparency.

### 4. `ERROR` (Rose Badge)
- **Criteria**:
  - Network timeout, 5xx server failure, or malformed JSON payload from upstream public APIs.
  - Logged into `pipeline_runs` table with retry capability.

---

## 3. Notable Real-World Edge Cases

### Case Study: Equinor ASA (Org 923609016)
- **Status**: `UNCERTAIN` (Flag: `FOREIGN_CURRENCY_USD`)
- **Revenue**: ~$67,956,000,000 USD
- **Rationale**: Pursuant to § 3-4 of the Norwegian Accounting Act, Equinor's functional currency is US Dollars due to global petroleum pricing. The platform displays `67.96 mrd USD` and highlights the currency in the profile and table rather than arbitrarily multiplying by an arbitrary exchange rate.
