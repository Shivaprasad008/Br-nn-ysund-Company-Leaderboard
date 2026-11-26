import sqlite3
import urllib.request
import urllib.error
import json
import time

conn = sqlite3.connect("norway_leaderboard.db")
conn.row_factory = sqlite3.Row
cur = conn.cursor()

# Get all companies
companies = cur.execute("SELECT org_number, name FROM companies").fetchall()
print(f"Total companies to check: {len(companies)}")

from data_pipeline.fetch_financials import RegnskapsregisteretFetcher
from data_pipeline.validate import validate_financial_record

fetcher = RegnskapsregisteretFetcher(delay_seconds=0.1, max_retries=2)

updated = 0
added_records = 0

for idx, comp in enumerate(companies, 1):
    org = comp["org_number"]
    name = comp["name"]
    try:
        records, val = fetcher.fetch_financial_accounts(org)
        if records:
            for rec in records:
                yr = rec.get("financial_year")
                if not yr or yr <= 0:
                    continue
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
                        ordinary_result_before_tax = excluded.ordinary_result_before_tax,
                        annual_result = excluded.annual_result,
                        extraction_status = excluded.extraction_status,
                        retrieved_at = datetime('now')
                """, (
                    org, yr, rec.get("period_start"), rec.get("period_end"),
                    rec.get("account_type", "SELSKAP"), rec.get("revenue"), rec.get("operating_profit"),
                    rec.get("ordinary_result_before_tax"), rec.get("annual_result"),
                    rec.get("currency", "NOK"), rec.get("revenue_field_used"),
                    rec_val["status"], rec_val["reason"],
                    "regnskapsregisteret", rec.get("source_reference_id")
                ))
                added_records += 1
            updated += 1
            conn.commit()
            if idx % 15 == 0 or idx == len(companies):
                print(f"[{idx}/{len(companies)}] Ingested {name}: {len(records)} records")
        else:
            if idx % 15 == 0:
                print(f"[{idx}/{len(companies)}] No new records for {name}")
    except Exception as e:
        print(f"Error for {org} {name}: {e}")

conn.commit()
print(f"\nDone! Updated {updated} companies with {added_records} records.")

# Recompute ranking_history so that rankings for all years exist
from data_pipeline.rank import compute_and_save_rankings
print("Recomputing rankings for all reporting periods...")
compute_and_save_rankings(conn)
conn.close()
print("Rankings updated successfully.")
