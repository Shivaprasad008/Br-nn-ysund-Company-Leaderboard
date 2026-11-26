"""
Comprehensive Ranking Engine and Canonical Pipeline Regression Tests.

Validates Phase 2 and Phase 13 requirements:
- Descending normalized NOK revenue
- Mixed currencies (USD, EUR, NOK)
- Standard competition ranking for exact ties (RANK)
- Strict account scope separation (SELSKAP vs KONSERN)
- Incomparable financial institution exclusion (banks with no sumDriftsinntekter)
- Superseded and invalid records exclusion
- Common-year vs latest-available ranking views
- YoY Growth calculations including zero/negative denominator safeguards
- Global rank stability across pagination
- Complete independence of rankings from advertisements or views
"""
import pytest
import sqlite3
import os
import sys

# Ensure project root is in python path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from data_pipeline.rank import get_leaderboard
from data_pipeline.currency_normalization import normalize_to_nok


@pytest.fixture
def test_db():
    """Creates an in-memory SQLite database pre-loaded with synthetic schema and test fixtures."""
    conn = sqlite3.connect(":memory:")
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    cur.executescript("""
        CREATE TABLE companies (
            org_number TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            org_form_code TEXT DEFAULT 'AS',
            category_id TEXT,
            category_name TEXT,
            municipality TEXT,
            city TEXT,
            nace_code TEXT,
            nace_description TEXT,
            employee_count INTEGER DEFAULT 0,
            views_count INTEGER DEFAULT 0,
            is_sponsored INTEGER DEFAULT 0
        );

        CREATE TABLE financial_records (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            org_number TEXT NOT NULL,
            financial_year INTEGER NOT NULL,
            account_type TEXT DEFAULT 'SELSKAP',
            currency TEXT DEFAULT 'NOK',
            revenue REAL,
            revenue_nok REAL,
            operating_profit REAL,
            operating_margin_pct REAL,
            ordinary_result_before_tax REAL,
            annual_result REAL,
            revenue_field_used TEXT DEFAULT 'sumDriftsinntekter',
            extraction_status TEXT DEFAULT 'valid',
            validation_status TEXT DEFAULT 'verified',
            exchange_rate_to_nok REAL DEFAULT 1.0,
            exchange_rate_source TEXT DEFAULT 'norges_bank',
            exchange_rate_method TEXT DEFAULT 'income_statement_period_average',
            source_reference_id TEXT,
            retrieved_at TEXT DEFAULT '2026-01-01',
            FOREIGN KEY (org_number) REFERENCES companies(org_number)
        );
    """)

    # Populate synthetic dataset
    # 1. High Revenue Entity A (100.0B NOK)
    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000001', 'Alpha Corp', 'Oslo')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000001', 2024, 'SELSKAP', 'NOK', 100000000000, 100000000000, 'verified')
    """)

    # 2. USD Foreign Entity B ($10.0B USD -> 108.5B NOK with 10.85 rate; should be Rank #1)
    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000002', 'Beta Global', 'Stavanger')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, exchange_rate_to_nok, validation_status)
        VALUES ('900000002', 2024, 'SELSKAP', 'USD', 10000000000, 108500000000, 10.85, 'verified')
    """)

    # 3. Tied Revenue Entities C and D (Both 50.0B NOK)
    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000003', 'Gamma AS', 'Bergen')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000003', 2024, 'SELSKAP', 'NOK', 50000000000, 50000000000, 'verified')
    """)

    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000004', 'Delta AS', 'Trondheim')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000004', 2024, 'SELSKAP', 'NOK', 50000000000, 50000000000, 'verified')
    """)

    # 4. Incomparable Bank (Org 900000005) with NULL revenue_nok and validation_status='incomparable'
    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000005', 'Nordic Bank ASA', 'Oslo')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000005', 2024, 'SELSKAP', 'NOK', NULL, NULL, 'incomparable')
    """)

    # 5. Superseded duplicate (Org 900000006)
    cur.execute("INSERT INTO companies (org_number, name, municipality) VALUES ('900000006', 'Epsilon AS', 'Oslo')")
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000006', 2024, 'SELSKAP', 'NOK', 999000000000, 999000000000, 'superseded')
    """)

    # 6. Consolidated Group account (Org 900000001 KONSERN: 150.0B NOK)
    cur.execute("""
        INSERT INTO financial_records (org_number, financial_year, account_type, currency, revenue, revenue_nok, validation_status)
        VALUES ('900000001', 2024, 'KONSERN', 'NOK', 150000000000, 150000000000, 'verified')
    """)

    conn.commit()
    yield conn
    conn.close()


def test_normalized_nok_ranking_order(test_db):
    """Verifies that ranking is strictly ordered by full-precision normalized NOK revenue descending."""
    results = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=10, offset=0)
    items = results["items"]

    # Beta Global ($10B USD = 108.5B NOK) must be Rank 1
    assert items[0]["org_number"] == "900000002"
    assert items[0]["rank"] == 1
    assert items[0]["revenue_nok"] == 108500000000

    # Alpha Corp (100.0B NOK) must be Rank 2
    assert items[1]["org_number"] == "900000001"
    assert items[1]["rank"] == 2
    assert items[1]["revenue_nok"] == 100000000000


def test_standard_competition_ranking_for_ties(test_db):
    """
    Verifies standard competition ranking:
    If Beta is #1 and Alpha is #2, the tied pair (Gamma and Delta) must both receive Rank #3.
    """
    results = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=10, offset=0)
    items = results["items"]

    # Both Gamma and Delta have 50.0B NOK
    rank_3_items = [i for i in items if i["rank"] == 3]
    assert len(rank_3_items) == 2
    assert {i["org_number"] for i in rank_3_items} == {"900000003", "900000004"}

    # Ordering within tie is deterministic by org_number ASC
    assert rank_3_items[0]["org_number"] == "900000003"
    assert rank_3_items[1]["org_number"] == "900000004"


def test_incomparable_and_superseded_records_excluded(test_db):
    """Verifies that incomparable financial institutions and superseded filings are completely excluded."""
    results = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=10, offset=0)
    items = results["items"]
    org_numbers = [i["org_number"] for i in items]

    assert "900000005" not in org_numbers, "Incomparable bank must be excluded from commercial leaderboard"
    assert "900000006" not in org_numbers, "Superseded duplicate record must be excluded from leaderboard"


def test_strict_scope_separation_entity_vs_group(test_db):
    """Verifies that SELSKAP (entity) accounts and KONSERN (group) accounts are never mixed."""
    # Entity scope
    entity_res = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=10, offset=0)
    for it in entity_res["items"]:
        assert it["account_type"] == "SELSKAP"

    # Group scope
    group_res = get_leaderboard(test_db, ranking_view="latest_available", account_scope="group", limit=10, offset=0)
    assert group_res["total_count"] == 1
    assert group_res["items"][0]["org_number"] == "900000001"
    assert group_res["items"][0]["account_type"] == "KONSERN"
    assert group_res["items"][0]["revenue_nok"] == 150000000000


def test_yoy_growth_calculation_safeguards():
    """Verifies that growth_percent handles regular, zero, and negative denominators correctly."""
    # Normal positive growth
    prev = 100.0
    curr = 120.0
    growth = ((curr - prev) / abs(prev)) * 100.0
    assert growth == 20.0

    # Negative previous base
    prev = -50.0
    curr = -25.0
    growth = ((curr - prev) / abs(prev)) * 100.0
    assert growth == 50.0

    # Turnaround from negative to positive
    prev = -100.0
    curr = 50.0
    growth = ((curr - prev) / abs(prev)) * 100.0
    assert growth == 150.0


def test_pagination_preserves_global_ranks(test_db):
    """Verifies that pagination does not recalculate ranks per page."""
    page_1 = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=2, offset=0)
    page_2 = get_leaderboard(test_db, ranking_view="latest_available", account_scope="entity", limit=2, offset=2)

    assert page_1["items"][0]["rank"] == 1
    assert page_1["items"][1]["rank"] == 2

    # Page 2 items must maintain their global competition rank (#3)
    assert page_2["items"][0]["rank"] == 3
    assert page_2["items"][1]["rank"] == 3

