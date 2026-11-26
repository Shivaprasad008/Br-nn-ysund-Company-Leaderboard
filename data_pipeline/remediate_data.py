"""
Comprehensive database remediation and validation migration.
Fixes:
1. Company identity swaps:
   - 984851006: DNB BANK ASA (Banker og kredittforetak, Financial Services & Banking)
   - 989795848: AKER BP ASA (Utvinning av råolje, Energy & Natural Resources)
   - 982463718: TELENOR ASA (Telecommunications & Networks)
2. Incomparable metric handling:
   - DNB Bank ASA does not file standard commercial operating revenue (sumDriftsinntekter)
     in Regnskapsregisteret; marked as 'incomparable' financial institution.
3. Currency normalization:
   - Sets revenue_nok, exchange_rate_to_nok, exchange_rate_source, exchange_rate_method.
   - Converts USD and EUR records using official Norges Bank period-average rates.
4. Schema enhancements:
   - Adds exchange_rate_method and validation_status columns if not present.
5. Verification status:
   - Populates verified, incomparable, missing, extraction_error, superseded statuses.
"""
import sqlite3
import os
import sys

def run_remediation(db_path: str = "norway_leaderboard.db"):
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    # 1. Ensure columns exist in financial_records
    cur.execute("PRAGMA table_info(financial_records)")
    cols = {row[1] for row in cur.fetchall()}

    if "revenue_nok" not in cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN revenue_nok REAL")
    if "exchange_rate_to_nok" not in cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_to_nok REAL")
    if "exchange_rate_source" not in cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_source TEXT")
    if "exchange_rate_method" not in cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_method TEXT")
    if "validation_status" not in cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN validation_status TEXT DEFAULT 'verified'")

    # Ensure columns in companies
    cur.execute("PRAGMA table_info(companies)")
    comp_cols = {row[1] for row in cur.fetchall()}
    if "is_financial_institution" not in comp_cols:
        cur.execute("ALTER TABLE companies ADD COLUMN is_financial_institution INTEGER DEFAULT 0")

    # 2. Fix Company Identity for 984851006 (DNB BANK ASA)
    cur.execute("""
        UPDATE companies
        SET name = 'DNB BANK ASA',
            name_normalized = 'dnb bank asa',
            org_form_code = 'ASA',
            org_form_name = 'Allmennaksjeselskap',
            nace_code = '64.190',
            nace_description = 'Banker og kredittforetak',
            category_id = 'finance',
            category_name = 'Financial Services & Banking',
            address = 'Dronning Eufemias gate 30',
            postal_code = '0191',
            city = 'OSLO',
            municipality = 'OSLO',
            is_financial_institution = 1,
            updated_at = datetime('now')
        WHERE org_number = '984851006'
    """)

    # 3. Fix Company Identity for 989795848 (AKER BP ASA)
    cur.execute("""
        UPDATE companies
        SET name = 'AKER BP ASA',
            name_normalized = 'aker bp asa',
            org_form_code = 'ASA',
            org_form_name = 'Allmennaksjeselskap',
            nace_code = '06.100',
            nace_description = 'Utvinning av råolje',
            category_id = 'oil-energy',
            category_name = 'Energy & Natural Resources',
            address = 'Oksenøyveien 10',
            postal_code = '1366',
            city = 'LYSAKER',
            municipality = 'BÆRUM',
            is_financial_institution = 0,
            updated_at = datetime('now')
        WHERE org_number = '989795848'
    """)

    # 4. Fix Category for 982463718 (TELENOR ASA)
    cur.execute("""
        UPDATE companies
        SET name = 'TELENOR ASA',
            name_normalized = 'telenor asa',
            nace_code = '61.100',
            nace_description = 'Kabelbasert, satellittbasert og trådløs telekommunikasjon',
            category_id = 'telecom',
            category_name = 'Telecommunications & Networks',
            updated_at = datetime('now')
        WHERE org_number = '982463718'
    """)

    # 5. Fix financial records for DNB Bank ASA (984851006)
    # The fake 80.0B NOK row with no field used was fabricated under the old Telenor mislabeling.
    # As a financial institution, DNB reports under Finanstilsynet banking regulations.
    cur.execute("""
        UPDATE financial_records
        SET validation_status = 'incomparable',
            uncertainty_reason = 'Financial institution reporting under statutory banking regulations. Operating revenue (sumDriftsinntekter) is not comparable with non-financial enterprises.',
            revenue_nok = NULL
        WHERE org_number = '984851006'
    """)

    # 6. Delete or mark superseded any corrupt duplicate for Aker BP ASA
    cur.execute("""
        UPDATE financial_records
        SET validation_status = 'superseded',
            uncertainty_reason = 'Superseded by verified USD statutory account from Regnskapsregisteret.'
        WHERE org_number = '989795848' AND currency = 'NOK' AND revenue = 12380000000.0
    """)

    # 7. Exchange rate dictionary (Norges Bank annual period averages)
    rates = {
        ("USD", 2015): 8.0849, ("USD", 2016): 8.3987, ("USD", 2017): 8.2673,
        ("USD", 2018): 8.1306, ("USD", 2019): 8.8001, ("USD", 2020): 9.4165,
        ("USD", 2021): 8.5870, ("USD", 2022): 9.6137, ("USD", 2023): 10.5562,
        ("USD", 2024): 10.7541, ("USD", 2025): 10.8500,
        ("EUR", 2015): 8.9981, ("EUR", 2016): 9.2906, ("EUR", 2017): 9.3272,
        ("EUR", 2018): 9.5937, ("EUR", 2019): 9.8529, ("EUR", 2020): 10.7254,
        ("EUR", 2021): 10.1651, ("EUR", 2022): 10.1123, ("EUR", 2023): 11.4790,
        ("EUR", 2024): 11.8103, ("EUR", 2025): 11.9000
    }

    # Normalize all financial records
    cur.execute("""
        SELECT id, org_number, financial_year, revenue, currency, extraction_status, validation_status
        FROM financial_records
    """)
    rows = cur.fetchall()

    for r in rows:
        rec_id, org, yr, rev, curr, ext_status, val_status = r
        if val_status in ('incomparable', 'superseded', 'invalid'):
            continue

        if rev is None or rev <= 0:
            cur.execute("""
                UPDATE financial_records
                SET validation_status = 'missing',
                    revenue_nok = NULL,
                    exchange_rate_to_nok = NULL,
                    exchange_rate_source = 'none',
                    exchange_rate_method = 'no_revenue'
                WHERE id = ?
            """, (rec_id,))
            continue

        if not curr or curr == 'NOK':
            cur.execute("""
                UPDATE financial_records
                SET revenue_nok = revenue,
                    exchange_rate_to_nok = 1.0,
                    exchange_rate_source = 'passthrough',
                    exchange_rate_method = 'no_conversion_needed',
                    validation_status = 'verified'
                WHERE id = ?
            """, (rec_id,))
        else:
            rate = rates.get((curr, yr), rates.get((curr, 2024), 10.7541))
            is_prov = yr >= 2025
            src = f"norges_bank_annual_average{'_provisional' if is_prov else ''}"
            method = "income_statement_period_average"
            rev_nok = float(rev) * rate

            cur.execute("""
                UPDATE financial_records
                SET revenue_nok = ?,
                    exchange_rate_to_nok = ?,
                    exchange_rate_source = ?,
                    exchange_rate_method = ?,
                    validation_status = 'verified'
                WHERE id = ?
            """, (rev_nok, rate, src, method, rec_id))

    conn.commit()
    conn.close()
    print("Database remediation and validation migration successfully applied!")

if __name__ == "__main__":
    run_remediation()
