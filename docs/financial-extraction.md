# Financial Extraction Methodology & Standards

## 1. Statutory Accounting Standards (NGAAP & IFRS)

In Norway, financial statements submitted to **Regnskapsregisteret** follow either:
- **NGAAP (Norwegian Generally Accepted Accounting Principles)** — governed by *Regnskapsloven av 1998*.
- **IFRS (International Financial Reporting Standards)** — mandatory for listed companies (ASA) and voluntary for large private companies (AS).

Under the official Brønnøysund electronic reporting schema (*oppstillingsplan STORE* and *FORENKLET*), the income statement (*resultatregnskap*) groups income under `driftsinntekter` (operating income).

---

## 2. Revenue Field Extraction Hierarchy

The extraction engine executes deterministic evaluation in the following priority:

```
Step 1: Check `resultatregnskapResultat.driftsresultat.driftsinntekter.sumDriftsinntekter`
        ├─ If present and > 0 ──► Use as Operating Revenue (field: "sumDriftsinntekter")
        └─ If null or 0 ──────► Proceed to Step 2

Step 2: Check `resultatregnskapResultat.driftsresultat.driftsinntekter.salgsinntekter`
        ├─ If present and > 0 ──► Use as Sales Revenue (field: "salgsinntekter")
        └─ If null or 0 ──────► Proceed to Step 3

Step 3: Check `resultatregnskapResultat.driftsresultat.driftsinntekter.annenDriftsinntekt`
        ├─ If present ─────────► Use as Other Operating Revenue (field: "annenDriftsinntekt")
        └─ If null ────────────► Mark revenue as null; status: "missing"
```

### Definitions
- **`sumDriftsinntekter`** (Total Operating Income): Sum of all revenue streams including core product/service sales, long-term contract income, and recurring operating proceeds.
- **`salgsinntekter`** (Sales Income): Net invoicing of goods and services within the entity's ordinary commercial operations.
- **`driftsresultat`** (Operating Profit / EBIT): Operating revenues minus operating expenses (`driftskostnad`), reflecting operational profitability before financing and tax.
- **Operating Margin %**: Computed as `(driftsresultat / revenue) * 100%`.

---

## 3. Financial Year & Accounting Period Detection

1. The financial reporting year is extracted from the fiscal end date (`regnskapsperiode.tilDato`):
   - Example: `"2024-12-31"` ──► Financial Year: `2024`
   - Example: `"2025-01-31"` ──► Financial Year: `2025`
2. **Fiscal Period Validation**:
   - Standard calendar/fiscal years range between **330 and 380 days**.
   - If `period_end - period_start < 330 days` (stub period for newly incorporated companies or accounting year shifts), the record is classified as `uncertain` with flag `SHORT_ACCOUNTING_PERIOD`.
   - If duration exceeds 380 days, flagged as `LONG_ACCOUNTING_PERIOD`.

---

## 4. Multi-Year & Multiple Account Type Resolution

Regnskapsregisteret can return multiple accounts for a single legal entity:
1. **Multiple Years**: Sorted chronologically by `tilDato` descending.
2. **Solo (`SELSKAP`) vs Group (`KONSERN`)**:
   - Many large corporations submit both an individual company account and a consolidated group account under the same corporate identifier.
   - The pipeline prioritizes `SELSKAP` accounts for rankings to prevent double-counting of revenues between parent and domestic operating subsidiaries.
   - Both records are preserved in `financial_records` for full transparency.
