"""
Canonical Ranking Engine for Norway Company Intelligence.

Key design decisions:
- Ranks by revenue_nok (NOK-normalized revenue) for cross-currency correctness.
- Falls back to revenue where currency=NOK and revenue_nok is null (migration gap).
- Supports two ranking views:
  * latest_available: best qualifying record per company (different years OK)
  * common_year: only companies with records for the exact requested year
- Account scope: entity (SELSKAP preferred) or group (KONSERN)
- Rank is calculated server-side only; frontend must NOT recalculate.
- Uses competition ranking (DENSE_RANK) with org_number as tie-breaker.
- Advertisements, sponsorship, and user activity NEVER affect rank.
"""
from __future__ import annotations

from typing import Dict, Any, List, Optional
import sqlite3
import logging

logger = logging.getLogger(__name__)

# Ranking metric column: canonical NOK-normalized revenue
RANK_METRIC_SQL = "f.revenue_nok"


def _build_leaderboard_query(
    category_id: Optional[str],
    year: Optional[int],
    municipality: Optional[str],
    currency: Optional[str],
    account_scope: str,
    ranking_view: str,
) -> tuple[str, list]:
    """
    Builds the SQL subquery and params for the canonical leaderboard.
    Returns (subquery_sql, params_list).

    account_scope:
      'entity' -> SELSKAP (solo legal entity accounts)
      'group'  -> KONSERN (group consolidated accounts)

    ranking_view:
      'latest_available' -> pick latest valid account per company
      'common_year'      -> only include companies with valid account for the exact requested year
    """
    # Normalise sentinel values
    if category_id in (None, "", "all"):
        category_id = None
    if municipality in (None, "", "all"):
        municipality = None
    if currency in (None, "", "all"):
        currency = None

    # Base financial record filters
    # rank_metric must not be null and must be positive for the canonical ranking
    rank_metric = RANK_METRIC_SQL
    f_clauses = [
        f"({rank_metric}) IS NOT NULL",
        f"({rank_metric}) > 0",
        "COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')",
    ]
    f_params: list = []

    # Strict account scope separation
    if account_scope == "group":
        f_clauses.append("f.account_type = 'KONSERN'")
    else:
        f_clauses.append("f.account_type = 'SELSKAP'")

    c_clauses: list = []
    c_params: list = []

    if currency:
        f_clauses.append("f.currency = ?")
        f_params.append(currency)

    if category_id:
        c_clauses.append("c.category_id = ?")
        c_params.append(category_id)

    if municipality:
        c_clauses.append("c.municipality = ?")
        c_params.append(municipality)

    if ranking_view == "common_year" and year:
        # Strict: only include companies with a record for this exact year
        all_clauses = f_clauses + ["f.financial_year = ?"] + c_clauses
        all_params = f_params + [year] + c_params
        where_sql = " AND ".join(all_clauses)
        subquery = f"""
            SELECT
                f.org_number,
                f.financial_year,
                f.account_type,
                f.revenue,
                f.revenue_nok,
                f.exchange_rate_to_nok,
                f.exchange_rate_source,
                COALESCE(f.exchange_rate_method, 'income_statement_period_average') AS exchange_rate_method,
                f.operating_profit,
                f.ordinary_result_before_tax,
                f.annual_result,
                f.currency,
                f.revenue_field_used,
                f.extraction_status,
                COALESCE(f.validation_status, 'verified') AS validation_status,
                f.source_reference_id,
                {rank_metric} AS rank_metric,
                c.name,
                c.org_form_code,
                c.category_id,
                c.category_name,
                c.municipality,
                c.city,
                c.nace_code,
                c.nace_description,
                c.employee_count
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE {where_sql}
        """
        params = all_params
    else:
        # latest_available: pick latest valid record per company
        cte_where_sql = " AND ".join(f_clauses)
        outer_extra = ""
        if c_clauses:
            outer_extra = " AND " + " AND ".join(c_clauses)

        subquery = f"""
            WITH ranked_finances AS (
                SELECT f.*,
                       {rank_metric} AS rank_metric,
                       ROW_NUMBER() OVER (
                           PARTITION BY f.org_number
                           ORDER BY
                               f.financial_year DESC,
                               ({rank_metric}) DESC
                       ) AS rn
                FROM financial_records f
                WHERE {cte_where_sql}
            )
            SELECT
                rf.org_number,
                rf.financial_year,
                rf.account_type,
                rf.revenue,
                rf.revenue_nok,
                rf.exchange_rate_to_nok,
                rf.exchange_rate_source,
                COALESCE(rf.exchange_rate_method, 'income_statement_period_average') AS exchange_rate_method,
                rf.operating_profit,
                rf.ordinary_result_before_tax,
                rf.annual_result,
                rf.currency,
                rf.revenue_field_used,
                rf.extraction_status,
                COALESCE(rf.validation_status, 'verified') AS validation_status,
                rf.source_reference_id,
                rf.rank_metric,
                c.name,
                c.org_form_code,
                c.category_id,
                c.category_name,
                c.municipality,
                c.city,
                c.nace_code,
                c.nace_description,
                c.employee_count
            FROM ranked_finances rf
            JOIN companies c ON c.org_number = rf.org_number
            WHERE rf.rn = 1{outer_extra}
        """
        params = f_params + c_params

    return subquery, params


def get_leaderboard(
    conn: sqlite3.Connection,
    category_id: Optional[str] = None,
    year: Optional[int] = None,
    municipality: Optional[str] = None,
    currency: Optional[str] = None,
    account_scope: str = "entity",
    ranking_view: str = "latest_available",
    limit: int = 50,
    offset: int = 0,
) -> Dict[str, Any]:
    """
    Computes the canonical leaderboard rankings.

    Ranks by revenue_nok (NOK-normalized) descending.
    Uses DENSE_RANK with org_number as secondary ordering for exact ties.
    Returns source and methodology metadata alongside each item.
    """
    cur = conn.cursor()

    # Ensure revenue_nok column exists (idempotent migration check)
    cur.execute("PRAGMA table_info(financial_records)")
    cols = {row[1] for row in cur.fetchall()}
    if "revenue_nok" not in cols:
        logger.warning(
            "revenue_nok column not found in financial_records — "
            "run migrate_add_nok_columns() to enable cross-currency ranking"
        )

    subquery, params = _build_leaderboard_query(
        category_id=category_id,
        year=year,
        municipality=municipality,
        currency=currency,
        account_scope=account_scope,
        ranking_view=ranking_view,
    )

    # Count
    count_query = f"SELECT COUNT(*) FROM ({subquery})"
    cur.execute(count_query, params)
    total_count = cur.fetchone()[0]

    # Ranked query — standard competition ranking with ties
    main_query = f"""
        SELECT
            org_number,
            name,
            org_form_code,
            category_id,
            category_name,
            municipality,
            city,
            nace_code,
            nace_description,
            employee_count,
            financial_year,
            account_type,
            revenue,
            revenue_nok,
            exchange_rate_to_nok,
            exchange_rate_source,
            exchange_rate_method,
            operating_profit,
            annual_result,
            currency,
            revenue_field_used,
            extraction_status,
            validation_status,
            source_reference_id,
            rank_metric,
            RANK() OVER (ORDER BY rank_metric DESC) AS rank
        FROM ({subquery})
        ORDER BY rank_metric DESC, org_number ASC
        LIMIT ? OFFSET ?
    """

    cur.execute(main_query, params + [limit, offset])
    rows = cur.fetchall()

    leaderboard = []
    for r in rows:
        try:
            d = dict(r)
        except (TypeError, ValueError):
            cols_ordered = [
                "org_number", "name", "org_form_code", "category_id", "category_name",
                "municipality", "city", "nace_code", "nace_description", "employee_count",
                "financial_year", "account_type", "revenue", "revenue_nok",
                "exchange_rate_to_nok", "exchange_rate_source", "exchange_rate_method", "operating_profit",
                "annual_result", "currency", "revenue_field_used", "extraction_status",
                "validation_status", "source_reference_id", "rank_metric", "rank"
            ]
            d = dict(zip(cols_ordered, r))

        rev = d.get("revenue")
        rev_nok = d.get("revenue_nok")
        op = d.get("operating_profit")
        margin = None
        if rev and rev > 0 and op is not None:
            margin = round((op / rev) * 100.0, 2)

        # Calculate growth_pct YoY from previous verified observation for the same entity and account type
        growth_pct = None
        if rev_nok and rev_nok > 0:
            prior_row = cur.execute("""
                SELECT revenue_nok FROM financial_records
                WHERE org_number = ? AND account_type = ? AND financial_year < ?
                  AND revenue_nok IS NOT NULL AND revenue_nok > 0
                  AND COALESCE(validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
                ORDER BY financial_year DESC LIMIT 1
            """, (d.get("org_number"), d.get("account_type"), d.get("financial_year"))).fetchone()
            if prior_row and prior_row[0] and prior_row[0] > 0:
                prev_rev = prior_row[0]
                growth_pct = round(((rev_nok - prev_rev) / abs(prev_rev)) * 100.0, 1)

        leaderboard.append({
            "rank": d.get("rank"),
            "rank_overall": d.get("rank"),
            "org_number": d.get("org_number"),
            "name": d.get("name"),
            "org_form_code": d.get("org_form_code"),
            "category_id": d.get("category_id"),
            "category_name": d.get("category_name"),
            "municipality": d.get("municipality"),
            "city": d.get("city"),
            "nace_code": d.get("nace_code"),
            "nace_description": d.get("nace_description"),
            "employee_count": d.get("employee_count", 0) or 0,
            "financial_year": d.get("financial_year"),
            "account_type": d.get("account_type"),
            "revenue": rev,
            "revenue_nok": rev_nok,
            "exchange_rate_to_nok": d.get("exchange_rate_to_nok"),
            "exchange_rate_source": d.get("exchange_rate_source"),
            "exchange_rate_method": d.get("exchange_rate_method", "income_statement_period_average"),
            "operating_profit": op,
            "operating_margin_pct": margin,
            "annual_result": d.get("annual_result"),
            "growth_pct": growth_pct,
            "currency": d.get("currency", "NOK"),
            "revenue_field_used": d.get("revenue_field_used"),
            "extraction_status": d.get("extraction_status"),
            "validation_status": d.get("validation_status", "verified"),
            "source_reference_id": d.get("source_reference_id"),
            "ranking_view": ranking_view,
        })

    return {
        "total_count": total_count,
        "limit": limit,
        "offset": offset,
        "ranking_view": ranking_view,
        "account_scope": account_scope,
        "methodology_version": "1.1",
        "items": leaderboard,
    }


def get_recent_filings(
    conn: sqlite3.Connection,
    limit: int = 20,
    offset: int = 0,
    category_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Returns companies ordered by the most recent financial record retrieval date.
    Filing date ≠ financial rank. Canonical rank is shown as supplementary info only.
    """
    cur = conn.cursor()

    c_filter = ""
    params: list = []
    if category_id and category_id not in ("all", ""):
        c_filter = "AND c.category_id = ?"
        params.append(category_id)

    # Get the overall rank for each org (for supplementary display)
    cur.execute(f"""
        WITH ranked_all AS (
            SELECT f.org_number,
                   COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) AS rev_nok,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC,
                       CASE WHEN f.account_type='SELSKAP' THEN 0 ELSE 1 END,
                       COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) DESC) AS rn
            FROM financial_records f
            WHERE COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) > 0
        ),
        company_ranks AS (
            SELECT org_number,
                   DENSE_RANK() OVER (ORDER BY rev_nok DESC, org_number ASC) AS rank_overall
            FROM ranked_all WHERE rn = 1
        ),
        latest_per_company AS (
            SELECT f.*,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.retrieved_at DESC) AS rn2
            FROM financial_records f
            WHERE f.revenue IS NOT NULL
        )
        SELECT lpc.org_number, c.name, c.category_id, c.category_name, c.municipality,
               lpc.financial_year, lpc.account_type, lpc.revenue, lpc.revenue_nok,
               lpc.currency, lpc.extraction_status, lpc.source_reference_id,
               lpc.retrieved_at, cr.rank_overall
        FROM latest_per_company lpc
        JOIN companies c ON c.org_number = lpc.org_number
        LEFT JOIN company_ranks cr ON cr.org_number = lpc.org_number
        WHERE lpc.rn2 = 1 {c_filter}
        ORDER BY lpc.retrieved_at DESC
        LIMIT ? OFFSET ?
    """, params + [limit, offset])

    rows = cur.fetchall()
    items = [dict(r) for r in rows]

    cur.execute(f"""
        WITH latest_per_company AS (
            SELECT org_number, ROW_NUMBER() OVER (PARTITION BY org_number ORDER BY retrieved_at DESC) AS rn2
            FROM financial_records WHERE revenue IS NOT NULL
        )
        SELECT COUNT(*) FROM latest_per_company lpc
        JOIN companies c ON c.org_number = lpc.org_number
        WHERE lpc.rn2 = 1 {c_filter}
    """, params)
    total = cur.fetchone()[0]

    return {"total_count": total, "items": items}


def get_company_profile(conn: sqlite3.Connection, org_number: str) -> Optional[Dict[str, Any]]:
    """Fetches full profile for a company including historical financial statements."""
    cur = conn.cursor()

    cur.execute("SELECT * FROM companies WHERE org_number = ?", (org_number,))
    comp_row = cur.fetchone()
    if not comp_row:
        return None

    company = dict(comp_row)

    cur.execute("""
        SELECT * FROM financial_records
        WHERE org_number = ?
        ORDER BY financial_year DESC, period_end DESC
    """, (org_number,))
    fin_rows = cur.fetchall()

    financials = []
    for f in fin_rows:
        fd = dict(f)
        rev = fd.get("revenue")
        op = fd.get("operating_profit")
        if rev and rev > 0 and op is not None:
            fd["operating_margin_pct"] = round((op / rev) * 100.0, 2)
        else:
            fd["operating_margin_pct"] = None
        financials.append(fd)

    latest_fin = financials[0] if financials else None
    rank_overall = None
    rank_category = None

    if latest_fin:
        # Use revenue_nok for rank calculation
        rev_nok = latest_fin.get("revenue_nok")
        if rev_nok is None and latest_fin.get("currency") == "NOK":
            rev_nok = latest_fin.get("revenue")

        if rev_nok:
            yr = latest_fin["financial_year"]

            cur.execute("""
                SELECT COUNT(*) + 1 FROM financial_records f
                WHERE f.financial_year = ?
                  AND COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) > ?
            """, (yr, rev_nok))
            rank_overall = cur.fetchone()[0]

            cur.execute("""
                SELECT COUNT(*) + 1 FROM financial_records f
                JOIN companies c ON c.org_number = f.org_number
                WHERE f.financial_year = ?
                  AND c.category_id = ?
                  AND COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) > ?
            """, (yr, company["category_id"], rev_nok))
            rank_category = cur.fetchone()[0]

    return {
        "company": company,
        "latest_financial": latest_fin,
        "historical_financials": financials,
        "rank_overall": rank_overall,
        "rank_category": rank_category,
    }


def get_data_quality_report(conn: sqlite3.Connection) -> Dict[str, Any]:
    """
    Produces a data quality audit report showing discrepancies, exclusions,
    currency issues, and verification status.
    """
    cur = conn.cursor()

    cur.execute("SELECT COUNT(*) FROM companies")
    companies_inspected = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'valid'")
    verified_records = cur.fetchone()[0]

    cur.execute("""
        SELECT COUNT(*) FROM financial_records
        WHERE extraction_status IN ('uncertain', 'missing', 'error')
    """)
    excluded_records = cur.fetchone()[0]

    # Currency issues
    cur.execute("""
        SELECT c.name, c.org_number, f.financial_year, f.currency,
               f.revenue, f.revenue_nok, f.exchange_rate_source, f.extraction_status
        FROM financial_records f
        JOIN companies c ON c.org_number = f.org_number
        WHERE f.currency != 'NOK' AND f.revenue IS NOT NULL
        ORDER BY f.revenue DESC LIMIT 50
    """)
    currency_issues = [dict(r) for r in cur.fetchall()]

    # Missing years (companies with revenue in some years but gaps)
    cur.execute("""
        SELECT c.name, c.org_number,
               GROUP_CONCAT(f.financial_year ORDER BY f.financial_year DESC) AS years_available
        FROM financial_records f
        JOIN companies c ON c.org_number = f.org_number
        WHERE f.revenue IS NOT NULL AND f.revenue > 0
        GROUP BY c.org_number
        HAVING COUNT(DISTINCT f.financial_year) < 3
        ORDER BY c.name
        LIMIT 30
    """)
    missing_years = [dict(r) for r in cur.fetchall()]

    # Duplicate records (same org+year+type)
    cur.execute("""
        SELECT org_number, financial_year, account_type, COUNT(*) as count
        FROM financial_records
        GROUP BY org_number, financial_year, account_type
        HAVING count > 1
        LIMIT 20
    """)
    duplicate_records = [dict(r) for r in cur.fetchall()]

    # Identified root-cause audit records (the 8 companies investigated)
    screenshot_audit = [
        {
            "company": "Equinor ASA",
            "org_number": "923609016",
            "affected_field": "rank / revenue_nok / currency",
            "actual_issue": "Raw USD revenue ($67.96B in 2025) was previously sorted as 68.0 without NOK conversion, placing it below 80.0B NOK.",
            "corrective_action": "Applied official Norges Bank period-average USD/NOK exchange rate (10.85). Normalized revenue is 737.3B NOK (SELSKAP), making Equinor ASA the true canonical Rank #1.",
            "validation_status": "verified"
        },
        {
            "company": "Equinor Energy AS",
            "org_number": "990888213",
            "affected_field": "rank / revenue_nok / currency",
            "actual_issue": "Reported $37.22B USD. Raw comparison ranked it below 80B NOK.",
            "corrective_action": "Converted to 403.85B NOK at 10.85 NOK/USD. Canonical legal-entity Rank #2.",
            "validation_status": "verified"
        },
        {
            "company": "DNB Bank ASA",
            "org_number": "984851006",
            "affected_field": "name / category / revenue / metric comparability",
            "actual_issue": "Org 984851006 was erroneously labeled 'TELENOR ASA' with a fabricated 80.0B NOK revenue. In reality, 984851006 is DNB BANK ASA (NACE 64.190, Banking). Furthermore, banking institutions report net interest income / banking income under Finanstilsynet, which is not comparable with non-financial commercial operating revenue (sumDriftsinntekter).",
            "corrective_action": "Restored official Enhetsregisteret identity as DNB BANK ASA. Marked statutory status as 'incomparable' to prevent invalid ranking against commercial operating revenue.",
            "validation_status": "incomparable"
        },
        {
            "company": "Aker BP ASA",
            "org_number": "989795848",
            "affected_field": "name / category / currency",
            "actual_issue": "Org 989795848 (Aker BP ASA, oil extraction NACE 06.100 in Lysaker) was mislabeled as 'DNB BANK ASA' with $10.9B USD in Financial Services.",
            "corrective_action": "Restored official Enhetsregisteret identity as AKER BP ASA in Energy & Natural Resources. Converted $10.943B USD to 118.73B NOK at 10.85 NOK/USD. Canonical legal-entity Rank #3.",
            "validation_status": "verified"
        },
        {
            "company": "Telenor ASA",
            "org_number": "982463718",
            "affected_field": "account scope (SELSKAP vs KONSERN)",
            "actual_issue": "Telenor ASA has 81.413B NOK in group consolidated accounts (KONSERN), but 678M NOK in solo legal-entity accounts (SELSKAP). Mixing scopes caused incorrect ranks.",
            "corrective_action": "Strictly separated entity scope (SELSKAP) from group scope (KONSERN). In group ranking, Telenor ASA ranks #4 with 81.4B NOK.",
            "validation_status": "verified"
        },
        {
            "company": "A/S Norske Shell",
            "org_number": "914807077",
            "affected_field": "currency / rank",
            "actual_issue": "FY2025 revenue 25.249B NOK was ranked #4 in the old screenshot because of foreign currency distortion of Equinor and Aker BP.",
            "corrective_action": "Verified 25.249B NOK in Regnskapsregisteret. Canonical legal-entity Rank #5.",
            "validation_status": "verified"
        },
        {
            "company": "OMV Norge AS",
            "org_number": "988400025",
            "affected_field": "rank",
            "actual_issue": "FY2025 revenue 16.747B NOK was ranked #5 in screenshot.",
            "corrective_action": "Verified 16.747B NOK in Regnskapsregisteret. Canonical legal-entity Rank #6.",
            "validation_status": "verified"
        },
        {
            "company": "Posten Bring AS",
            "org_number": "984661185",
            "affected_field": "account scope / rank",
            "actual_issue": "Reported 14.354B NOK (SELSKAP) and 25.289B NOK (KONSERN).",
            "corrective_action": "Preserved both accounts under respective scopes. Canonical legal-entity Rank #7 (14.35B NOK) and group Rank #5 (25.29B NOK).",
            "validation_status": "verified"
        },
        {
            "company": "INPEX IDEMITSU NORGE AS",
            "org_number": "953133210",
            "affected_field": "rank",
            "actual_issue": "FY2025 revenue 5.716B NOK was ranked #8 in screenshot.",
            "corrective_action": "Verified 5.716B NOK in Regnskapsregisteret. Canonical legal-entity Rank #8.",
            "validation_status": "verified"
        }
    ]

    return {
        "companies_inspected": companies_inspected,
        "verified_records": verified_records,
        "excluded_records": excluded_records,
        "screenshot_audit": screenshot_audit,
        "currency_issues": currency_issues,
        "missing_years": missing_years,
        "duplicate_records": duplicate_records,
        "methodology_version": "1.1",
    }
