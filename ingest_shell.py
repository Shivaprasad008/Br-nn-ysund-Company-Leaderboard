import sqlite3
import urllib.request
import json
from data_pipeline.normalize import normalize_org_number
from data_pipeline.classify import CategoryClassifier
from data_pipeline.fetch_financials import RegnskapsregisteretFetcher
from data_pipeline.validate import validate_financial_record

conn = sqlite3.connect("norway_leaderboard.db")
cur = conn.cursor()
classifier = CategoryClassifier()
fetcher = RegnskapsregisteretFetcher()

org = "910245089" # A/S Norske Shell
url = f"https://data.brreg.no/enhetsregisteret/api/enheter/{org}"
req = urllib.request.Request(url, headers={"Accept": "application/json", "User-Agent": "NorwayLeaderboard/1.0"})

try:
    with urllib.request.urlopen(req, timeout=10) as resp:
        data = json.loads(resp.read().decode())
        name = data.get("navn")
        nace = data.get("naeringskode1", {}).get("kode")
        nace_desc = data.get("naeringskode1", {}).get("beskrivelse")
        cat_id, cat_name = classifier.classify(nace)
        post = data.get("forretningsadresse") or data.get("postadresse") or {}
        city = post.get("poststed")
        muni = post.get("kommune")
        muni_num = post.get("kommunenummer")
        addr = ", ".join(post.get("adresse") or [])
        postal_code = post.get("postnummer")
        org_form = data.get("organisasjonsform", {}).get("kode")
        org_form_desc = data.get("organisasjonsform", {}).get("beskrivelse")
        reg_date = data.get("registreringsdatoEnhetsregisteret")
        emp = data.get("antallAnsatte")

        cur.execute("""
            INSERT INTO companies (
                org_number, name, name_normalized, org_form_code, org_form_name,
                nace_code, nace_description, category_id, category_name, address,
                postal_code, city, municipality, municipality_number,
                registration_date, is_in_liquidation, is_bankrupt, employee_count,
                updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(org_number) DO UPDATE SET
                name=excluded.name, category_id=excluded.category_id, category_name=excluded.category_name
        """, (
            org, name, name.upper(), org_form, org_form_desc,
            nace, nace_desc, cat_id, cat_name, addr,
            postal_code, city, muni, muni_num,
            reg_date, 0, 0, emp
        ))
        conn.commit()
        print(f"Saved company: {name} ({org})")

        # Now fetch financials
        records, val = fetcher.fetch_financial_accounts(org)
        print(f"Financial records found: {len(records)}")
        for rec in records:
            yr = rec.get("financial_year")
            if not yr: continue
            rec_val = validate_financial_record(rec, has_records=True)
            cur.execute("""
                INSERT INTO financial_records (
                    org_number, financial_year, period_start, period_end,
                    account_type, revenue, operating_profit, ordinary_result_before_tax,
                    annual_result, currency, revenue_field_used, extraction_status,
                    uncertainty_reason, source_api, source_reference_id, retrieved_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                ON CONFLICT(org_number, financial_year, account_type) DO UPDATE SET
                    revenue = excluded.revenue,
                    operating_profit = excluded.operating_profit,
                    currency = excluded.currency,
                    retrieved_at = datetime('now')
            """, (
                org, yr, rec.get("period_start"), rec.get("period_end"),
                rec.get("account_type", "SELSKAP"), rec.get("revenue"), rec.get("operating_profit"),
                rec.get("ordinary_result_before_tax"), rec.get("annual_result"),
                rec.get("currency", "NOK"), rec.get("revenue_field_used"),
                rec_val["status"], rec_val["reason"],
                "regnskapsregisteret", rec.get("source_reference_id")
            ))
        conn.commit()
        print("Financial records committed for Shell.")
except Exception as e:
    print(f"Error fetching Shell: {e}")

conn.close()
