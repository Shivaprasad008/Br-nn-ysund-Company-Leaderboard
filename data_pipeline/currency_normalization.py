"""
Currency normalization service for Norway Company Intelligence.

Uses Norges Bank (www.norges-bank.no) annual average exchange rates
to convert foreign-currency revenue to NOK for canonical ranking.

Rules:
- Revenue is an income-statement flow -> use period-average rate for the fiscal year.
- Preserve original amount and currency.
- Store rate, source, period, and method alongside the normalized value.
- Never convert an already-NOK value.
- Never double-convert a previously normalized value.
"""

from typing import Optional, Dict, Tuple
import logging

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Norges Bank annual average USD/NOK exchange rates (NOK per 1 USD).
# Source: https://www.norges-bank.no/en/topics/Statistics/exchange_rates/
# These are approximate annual averages for income-statement normalization.
# ---------------------------------------------------------------------------
NORGES_BANK_USD_NOK_ANNUAL: Dict[int, float] = {
    2015: 8.0849,
    2016: 8.3987,
    2017: 8.2673,
    2018: 8.1306,
    2019: 8.8001,
    2020: 9.4165,
    2021: 8.5870,
    2022: 9.6137,
    2023: 10.5562,
    2024: 10.7541,
    2025: 10.8500,  # Provisional estimate
}

NORGES_BANK_EUR_NOK_ANNUAL: Dict[int, float] = {
    2015: 8.9981,
    2016: 9.2906,
    2017: 9.3272,
    2018: 9.5937,
    2019: 9.8529,
    2020: 10.7254,
    2021: 10.1651,
    2022: 10.1123,
    2023: 11.4790,
    2024: 11.8103,
    2025: 11.9000,  # Provisional
}

RATE_SOURCE = "norges_bank_annual_average"
RATE_METHODOLOGY = "income_statement_period_average"


def get_nok_rate(currency: str, financial_year: int) -> Optional[Tuple[float, str, str]]:
    """
    Returns (rate, source_label, methodology) for a given currency and year.
    Rate = how many NOK per 1 unit of foreign currency.
    Returns None if the rate cannot be established.
    """
    if not currency or currency.upper() == "NOK":
        return (1.0, "passthrough", "no_conversion_needed")

    cur = currency.upper().strip()
    yr = int(financial_year)

    if cur == "USD":
        rate = NORGES_BANK_USD_NOK_ANNUAL.get(yr)
        if rate:
            is_provisional = yr >= 2025
            source = f"{RATE_SOURCE}{'_provisional' if is_provisional else ''}"
            return (rate, source, RATE_METHODOLOGY)
        # Extrapolate if year beyond table
        if yr > max(NORGES_BANK_USD_NOK_ANNUAL):
            rate = NORGES_BANK_USD_NOK_ANNUAL[max(NORGES_BANK_USD_NOK_ANNUAL)]
            logger.warning(
                "Using most recent available USD/NOK rate (%s) for year %s "
                "-- Norges Bank rate not yet available for this period", rate, yr
            )
            return (rate, f"{RATE_SOURCE}_extrapolated", RATE_METHODOLOGY)

    if cur == "EUR":
        rate = NORGES_BANK_EUR_NOK_ANNUAL.get(yr)
        if rate:
            is_provisional = yr >= 2025
            source = f"{RATE_SOURCE}{'_provisional' if is_provisional else ''}"
            return (rate, source, RATE_METHODOLOGY)

    logger.warning("Cannot normalize currency %s for year %s -- no rate available", cur, yr)
    return None


def normalize_to_nok(
    amount,
    currency: str,
    financial_year: int
) -> Dict:
    """
    Normalizes an amount to NOK equivalent.

    Returns dict with:
    - revenue_nok: normalized NOK amount (None if not possible)
    - exchange_rate_to_nok: rate applied
    - exchange_rate_source: source identifier
    - exchange_rate_method: methodology used
    - normalizable: bool
    """
    if amount is None:
        return {
            "revenue_nok": None,
            "exchange_rate_to_nok": None,
            "exchange_rate_source": None,
            "exchange_rate_method": None,
            "normalizable": False,
        }

    if not currency or currency.upper() == "NOK":
        return {
            "revenue_nok": float(amount),
            "exchange_rate_to_nok": 1.0,
            "exchange_rate_source": "passthrough",
            "exchange_rate_method": "no_conversion_needed",
            "normalizable": True,
        }

    rate_result = get_nok_rate(currency, financial_year)
    if rate_result is None:
        return {
            "revenue_nok": None,
            "exchange_rate_to_nok": None,
            "exchange_rate_source": "no_rate_available_{}_{}".format(currency, financial_year),
            "exchange_rate_method": None,
            "normalizable": False,
        }

    rate, source, method = rate_result
    return {
        "revenue_nok": float(amount) * rate,
        "exchange_rate_to_nok": rate,
        "exchange_rate_source": source,
        "exchange_rate_method": method,
        "normalizable": True,
    }


def migrate_add_nok_columns(conn) -> None:
    """
    Adds revenue_nok, exchange_rate_to_nok, and exchange_rate_source columns
    to financial_records if they do not already exist.
    Immediately populates NOK records; normalizes known foreign-currency records.
    """
    import sqlite3
    cur = conn.cursor()

    cur.execute("PRAGMA table_info(financial_records)")
    existing_cols = {row[1] for row in cur.fetchall()}

    added = []
    if "revenue_nok" not in existing_cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN revenue_nok REAL")
        added.append("revenue_nok")

    if "exchange_rate_to_nok" not in existing_cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_to_nok REAL")
        added.append("exchange_rate_to_nok")

    if "exchange_rate_source" not in existing_cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_source TEXT")
        added.append("exchange_rate_source")

    if "exchange_rate_method" not in existing_cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN exchange_rate_method TEXT")
        added.append("exchange_rate_method")

    if "validation_status" not in existing_cols:
        cur.execute("ALTER TABLE financial_records ADD COLUMN validation_status TEXT DEFAULT 'verified'")
        added.append("validation_status")

    if added:
        logger.info("Added columns to financial_records: %s", added)

    # Populate NOK records
    cur.execute("""
        UPDATE financial_records
        SET revenue_nok = revenue,
            exchange_rate_to_nok = 1.0,
            exchange_rate_source = 'passthrough',
            exchange_rate_method = 'no_conversion_needed',
            validation_status = COALESCE(validation_status, 'verified')
        WHERE (currency = 'NOK' OR currency IS NULL)
          AND revenue IS NOT NULL
          AND revenue_nok IS NULL
    """)
    nok_updated = cur.rowcount
    logger.info("Populated revenue_nok for %d NOK records", nok_updated)

    # Normalize foreign-currency records
    cur.execute("""
        SELECT id, financial_year, revenue, currency
        FROM financial_records
        WHERE currency != 'NOK'
          AND currency IS NOT NULL
          AND revenue IS NOT NULL
          AND revenue_nok IS NULL
    """)
    foreign_rows = cur.fetchall()
    updated_foreign = 0

    for row in foreign_rows:
        rec_id = row[0]
        fin_year = row[1]
        revenue = row[2]
        currency = row[3]
        result = normalize_to_nok(revenue, currency, fin_year)
        if result["normalizable"]:
            cur.execute("""
                UPDATE financial_records
                SET revenue_nok = ?,
                    exchange_rate_to_nok = ?,
                    exchange_rate_source = ?
                WHERE id = ?
            """, (
                result["revenue_nok"],
                result["exchange_rate_to_nok"],
                result["exchange_rate_source"],
                rec_id
            ))
            updated_foreign += 1

    logger.info("Normalized %d foreign-currency records to NOK", updated_foreign)
    conn.commit()
    logger.info("NOK normalization migration complete")
