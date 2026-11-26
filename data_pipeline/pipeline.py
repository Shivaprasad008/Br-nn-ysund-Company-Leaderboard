"""
Data Pipeline Orchestrator for Norway Company Revenue Leaderboard.
Collects official data from Brønnøysundregistrene (Enhetsregisteret and Regnskapsregisteret),
validates, classifies, normalizes, and populates the database.
"""
import sys
import os
import time
import uuid
import argparse
import logging
from datetime import datetime
from typing import List, Dict, Any, Optional

# Ensure project root is in path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from data_pipeline.database import init_db, get_connection
from data_pipeline.classify import CategoryClassifier
from data_pipeline.fetch_companies import EnhetsregisteretFetcher
from data_pipeline.fetch_financials import RegnskapsregisteretFetcher
from data_pipeline.validate import validate_company_metadata, validate_financial_record
from data_pipeline.normalize import normalize_org_number
from data_pipeline.currency_normalization import normalize_to_nok

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s"
)
logger = logging.getLogger("pipeline")

# Notable marquee Norwegian companies across sectors to guarantee iconic data
MARQUEE_ORGS = [
    # Energy / Industrial
    "923609016",  # Equinor ASA
    "989795848",  # Aker BP ASA
    "943753781",  # Kongsberg Gruppen ASA
    "916527581",  # Tomra Systems ASA
    "914778271",  # Yara International ASA
    "919477822",  # Norsk Hydro ASA
    # Software & Telecom
    "982463718",  # Telenor ASA
    "988371351",  # Bouvet ASA
    "947006749",  # Nordic Semiconductor ASA
    "997534444",  # Crayon Group Holding ASA
    "997770210",  # Kahoot! AS
    "985224323",  # Webstep ASA
    "979642121",  # Computas AS
    "980004944",  # Bekk Consulting AS
    # Consulting & Professional
    "987481170",  # Multiconsult ASA
    "979865287",  # Norconsult ASA
    "976775503",  # Advokatfirmaet Thommessen AS
    "982098670",  # Advokatfirmaet Wiersholm AS
    "984851006",  # Telenor ASA (Operating Entity)
    "974760673",  # Brønnøysundregistrene (public agency test)
    # Marketing & Media
    "933739384",  # Schibsted ASA
    "988583421",  # Try AS
    "990888213",  # Equinor Energy AS
    "984242697",  # Amedia AS
    # Construction & Real Estate
    "926275801",  # Veidekke ASA
    "983944647",  # AF Gruppen ASA
    "980995821",  # Entra ASA
    "984074204",  # Olav Thon Eiendomsselskap ASA
    # Restaurants & Hospitality
    "983695272",  # Scandic Hotels AS
    "980753585",  # Nordic Choice Commercial Services AS (Strawberry)
    "981155991",  # Umoe Restaurants AS
    "980313882",  # Bitastad AS
    # Retail & E-commerce
    "930064564",  # NorgesGruppen ASA
    "920783678",  # Reitan Retail AS
    "988390771",  # Elkjøp Nordic AS
    "985244510",  # Komplett ASA
    "982798930",  # XXL ASA
    "984661185",  # Posten Bring AS
    "983738478",  # Vy Gruppen AS
]

CATEGORY_NACE_SEEDS = [
    # Software & IT Services
    {"nace": "62.100", "category": "software-it", "count": 18},
    {"nace": "62.200", "category": "software-it", "count": 18},
    # Consulting & Professional
    {"nace": "70.200", "category": "consulting-professional", "count": 18},
    {"nace": "69.100", "category": "consulting-professional", "count": 12},
    # Construction & Real Estate
    {"nace": "41.000", "category": "construction-real-estate", "count": 18},
    {"nace": "68.200", "category": "construction-real-estate", "count": 15},
    # Marketing & Media
    {"nace": "73.110", "category": "marketing-media", "count": 18},
    # Restaurants & Hospitality
    {"nace": "55.100", "category": "hospitality-restaurants", "count": 15},
    {"nace": "56.110", "category": "hospitality-restaurants", "count": 18},
    # Retail & E-commerce
    {"nace": "47.110", "category": "retail-ecommerce", "count": 18},
    {"nace": "47.910", "category": "retail-ecommerce", "count": 12},
    # Energy & Industrial
    {"nace": "28.990", "category": "energy-industrial", "count": 15},
    {"nace": "06.100", "category": "energy-industrial", "count": 10},
]


def run_pipeline(
    db_path: Optional[str] = None,
    mode: str = "standard",
    specific_orgs: Optional[List[str]] = None,
    delay_sec: float = 0.15
) -> Dict[str, Any]:
    """
    Executes the ingestion, validation, and ranking pipeline.
    """
    init_db(db_path)
    conn = get_connection(db_path)

    run_id = str(uuid.uuid4())
    started_at = datetime.utcnow().isoformat()

    cur = conn.cursor()
    cur.execute("""
        INSERT INTO pipeline_runs (run_id, started_at, status, notes)
        VALUES (?, ?, 'running', ?)
    """, (run_id, started_at, f"Pipeline mode: {mode}"))
    conn.commit()

    classifier = CategoryClassifier()
    enhets_fetcher = EnhetsregisteretFetcher(classifier=classifier, delay_seconds=delay_sec)
    regnskap_fetcher = RegnskapsregisteretFetcher(delay_seconds=delay_sec)

    companies_to_process: Dict[str, Dict[str, Any]] = {}

    # 1. Gather target companies
    if specific_orgs:
        logger.info(f"Targeting {len(specific_orgs)} specific organizations...")
        for org in specific_orgs:
            c = enhets_fetcher.fetch_company_by_org(org)
            if c:
                companies_to_process[c["org_number"]] = c
    else:
        # Step A: Always include marquee companies
        logger.info(f"Fetching {len(MARQUEE_ORGS)} marquee Norwegian companies...")
        for org in MARQUEE_ORGS:
            c = enhets_fetcher.fetch_company_by_org(org)
            if c:
                companies_to_process[c["org_number"]] = c
            time.sleep(delay_sec)

        # Step B: Fetch across sector NACE codes
        if mode in ("standard", "full"):
            records_per_seed = 15 if mode == "full" else 10
            logger.info(f"Fetching NACE industry seeds (~{records_per_seed} per code with min employees)...")
            for seed in CATEGORY_NACE_SEEDS:
                nace_code = seed["nace"]
                fetched = enhets_fetcher.fetch_companies_by_nace(
                    nace_prefix=nace_code,
                    max_records=records_per_seed,
                    org_form="AS",
                    min_employees=5
                )
                for comp in fetched:
                    if comp["org_number"] not in companies_to_process:
                        companies_to_process[comp["org_number"]] = comp

    logger.info(f"Total unique companies assembled for processing: {len(companies_to_process)}")

    # 2. Process each company and retrieve financial statements
    companies_saved = 0
    financials_fetched = 0
    valid_count = 0
    missing_count = 0
    uncertain_count = 0
    errors_count = 0

    idx = 0
    total = len(companies_to_process)

    for org_nr, comp in companies_to_process.items():
        idx += 1
        logger.info(f"[{idx}/{total}] Processing {comp['name']} ({org_nr})...")

        # Validate company metadata
        is_comp_valid, comp_issues = validate_company_metadata(comp)

        # Save company to database
        cur.execute("""
            INSERT INTO companies (
                org_number, name, name_normalized, org_form_code, org_form_name,
                nace_code, nace_description, category_id, category_name, address,
                postal_code, city, municipality, municipality_number, county,
                registration_date, is_in_liquidation, is_bankrupt, employee_count,
                registered_in_mva, last_submitted_annual_account_year, website,
                updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            ON CONFLICT(org_number) DO UPDATE SET
                name = excluded.name,
                name_normalized = excluded.name_normalized,
                category_id = excluded.category_id,
                category_name = excluded.category_name,
                employee_count = excluded.employee_count,
                last_submitted_annual_account_year = excluded.last_submitted_annual_account_year,
                updated_at = datetime('now')
        """, (
            comp["org_number"], comp["name"], comp["name_normalized"], comp["org_form_code"], comp["org_form_name"],
            comp["nace_code"], comp["nace_description"], comp["category_id"], comp["category_name"], comp["address"],
            comp["postal_code"], comp["city"], comp["municipality"], comp["municipality_number"], comp["county"],
            comp["registration_date"], comp["is_in_liquidation"], comp["is_bankrupt"], comp["employee_count"],
            comp["registered_in_mva"], comp["last_submitted_annual_account_year"], comp["website"]
        ))
        companies_saved += 1

        # Fetch financial statements from Regnskapsregisteret
        records, validation = regnskap_fetcher.fetch_financial_accounts(org_nr)
        status = validation.get("status", "error")

        if status == "valid":
            valid_count += 1
        elif status == "missing":
            missing_count += 1
        elif status == "uncertain":
            uncertain_count += 1
        else:
            errors_count += 1

        # Save all available annual records
        if records:
            for rec in records:
                rec_validation = validate_financial_record(rec, has_records=True)
                nok_norm = normalize_to_nok(rec.get("revenue"), rec.get("currency"), rec.get("financial_year", 0))
                cur.execute("""
                    INSERT INTO financial_records (
                        org_number, financial_year, period_start, period_end,
                        account_type, revenue, revenue_nok, exchange_rate_to_nok,
                        exchange_rate_source, operating_profit, ordinary_result_before_tax,
                        annual_result, currency, revenue_field_used, extraction_status,
                        uncertainty_reason, source_api, source_reference_id, retrieved_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                    ON CONFLICT(org_number, financial_year, account_type) DO UPDATE SET
                        revenue = excluded.revenue,
                        revenue_nok = excluded.revenue_nok,
                        exchange_rate_to_nok = excluded.exchange_rate_to_nok,
                        exchange_rate_source = excluded.exchange_rate_source,
                        operating_profit = excluded.operating_profit,
                        ordinary_result_before_tax = excluded.ordinary_result_before_tax,
                        annual_result = excluded.annual_result,
                        extraction_status = excluded.extraction_status,
                        uncertainty_reason = excluded.uncertainty_reason,
                        retrieved_at = datetime('now')
                """, (
                    org_nr, rec["financial_year"], rec["period_start"], rec["period_end"],
                    rec["account_type"], rec["revenue"], nok_norm.get("revenue_nok"),
                    nok_norm.get("exchange_rate_to_nok"), nok_norm.get("exchange_rate_source"),
                    rec["operating_profit"], rec["ordinary_result_before_tax"],
                    rec["annual_result"], rec["currency"], rec["revenue_field_used"],
                    rec_validation["status"], rec_validation["reason"],
                    "regnskapsregisteret", rec["source_reference_id"]
                ))
                financials_fetched += 1
        else:
            # Insert placeholder with status 'missing' or 'error' so company status is transparent
            cur.execute("""
                INSERT OR IGNORE INTO financial_records (
                    org_number, financial_year, account_type, extraction_status,
                    uncertainty_reason, source_api, retrieved_at
                ) VALUES (?, 0, 'NONE', ?, ?, 'regnskapsregisteret', datetime('now'))
            """, (org_nr, status, validation.get("reason")))

        conn.commit()
        time.sleep(delay_sec)

    completed_at = datetime.utcnow().isoformat()
    cur.execute("""
        UPDATE pipeline_runs SET
            completed_at = ?,
            status = 'completed',
            companies_scanned = ?,
            companies_saved = ?,
            financials_fetched = ?,
            valid_records = ?,
            missing_records = ?,
            uncertain_records = ?,
            errors_count = ?
        WHERE run_id = ?
    """, (
        completed_at, total, companies_saved, financials_fetched,
        valid_count, missing_count, uncertain_count, errors_count, run_id
    ))
    conn.commit()
    conn.close()

    summary = {
        "run_id": run_id,
        "companies_processed": total,
        "companies_saved": companies_saved,
        "financial_records_saved": financials_fetched,
        "valid_companies": valid_count,
        "missing_companies": missing_count,
        "uncertain_companies": uncertain_count,
        "errors_count": errors_count,
        "status": "completed"
    }
    logger.info(f"Pipeline finished successfully: {summary}")
    return summary


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run Norway Company Leaderboard Ingestion Pipeline")
    parser.add_argument("--mode", choices=["quick", "standard", "full"], default="standard",
                        help="Ingestion mode (quick: marquee only, standard: marquee + seeds, full: deep crawl)")
    parser.add_argument("--orgs", type=str, help="Comma-separated org numbers to ingest")
    parser.add_argument("--delay", type=float, default=0.15, help="Delay in seconds between API calls")
    args = parser.parse_args()

    org_list = [o.strip() for o in args.orgs.split(",")] if args.orgs else None
    run_pipeline(mode=args.mode, specific_orgs=org_list, delay_sec=args.delay)
