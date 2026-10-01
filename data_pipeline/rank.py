"""
Ranking and leaderboard query engine.
Calculates ranks, percentiles, margins, and supports filtering by category, year, and municipality.
"""
from typing import Dict, Any, List, Optional
import sqlite3


def get_leaderboard(
    conn: sqlite3.Connection,
    category_id: Optional[str] = None,
    year: Optional[int] = None,
    municipality: Optional[str] = None,
    currency: Optional[str] = None,
    limit: int = 50,
    offset: int = 0
) -> Dict[str, Any]:
    """
    Computes leaderboard rankings dynamically.
    Joins companies with their latest/specified valid financial records.
    """
    cur = conn.cursor()

    # Normalise sentinel "all" values to None (treat as no filter)
    if category_id in (None, "", "all"):
        category_id = None
    if municipality in (None, "", "all"):
        municipality = None
    if currency in (None, "", "all"):
        currency = None

    # Build where clauses, separating financial-record filters (f.*) from company filters (c.*)
    # This matters for the no-year CTE path where f.* filters must go inside the CTE.
    f_clauses: list = ["f.revenue IS NOT NULL", "f.revenue > 0"]  # always applied to financial_records
    f_params: list = []
    c_clauses: list = []   # applied after JOIN on companies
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

    if year:
        # Simple flat query — apply all filters in one WHERE
        all_clauses = f_clauses + ["f.financial_year = ?"] + c_clauses
        all_params = f_params + [year] + c_params
        where_sql = " AND ".join(all_clauses)
        subquery = f"""
            SELECT f.*, c.name, c.org_form_code, c.category_id, c.category_name,
                   c.municipality, c.city, c.nace_code, c.nace_description, c.employee_count
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE {where_sql}
        """
        params = all_params
    else:
        # CTE path: f.* filters go inside the CTE, c.* filters go in the outer WHERE
        cte_where_sql = " AND ".join(f_clauses)
        outer_extra = " AND " + " AND ".join(c_clauses) if c_clauses else ""
        subquery = f"""
            WITH ranked_finances AS (
                SELECT f.*,
                       ROW_NUMBER() OVER (
                           PARTITION BY f.org_number
                           ORDER BY f.financial_year DESC,
                                    CASE WHEN f.account_type = 'SELSKAP' THEN 0 ELSE 1 END,
                                    f.revenue DESC
                       ) as rn
                FROM financial_records f
                WHERE {cte_where_sql}
            )
            SELECT rf.*, c.name, c.org_form_code, c.category_id, c.category_name,
                   c.municipality, c.city, c.nace_code, c.nace_description, c.employee_count
            FROM ranked_finances rf
            JOIN companies c ON c.org_number = rf.org_number
            WHERE rf.rn = 1{outer_extra}
        """
        params = f_params + c_params

    count_query = f"SELECT COUNT(*) FROM ({subquery})"
    cur.execute(count_query, params)
    total_count = cur.fetchone()[0]

    # Main ranking query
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
            operating_profit,
            annual_result,
            currency,
            revenue_field_used,
            extraction_status,
            source_reference_id,
            DENSE_RANK() OVER (ORDER BY revenue DESC) as rank
        FROM ({subquery})
        ORDER BY revenue DESC
        LIMIT ? OFFSET ?
    """

    cur.execute(main_query, params + [limit, offset])
    rows = cur.fetchall()

    leaderboard = []
    for r in rows:
        rev = r["revenue"]
        op = r["operating_profit"]
        margin = None
        if rev and rev > 0 and op is not None:
            margin = round((op / rev) * 100.0, 2)

        leaderboard.append({
            "rank": r["rank"],
            "org_number": r["org_number"],
            "name": r["name"],
            "org_form_code": r["org_form_code"],
            "category_id": r["category_id"],
            "category_name": r["category_name"],
            "municipality": r["municipality"],
            "city": r["city"],
            "nace_code": r["nace_code"],
            "nace_description": r["nace_description"],
            "employee_count": r["employee_count"],
            "financial_year": r["financial_year"],
            "account_type": r["account_type"],
            "revenue": rev,
            "operating_profit": op,
            "operating_margin_pct": margin,
            "annual_result": r["annual_result"],
            "currency": r["currency"],
            "revenue_field_used": r["revenue_field_used"],
            "extraction_status": r["extraction_status"],
            "source_reference_id": r["source_reference_id"]
        })

    return {
        "total_count": total_count,
        "limit": limit,
        "offset": offset,
        "items": leaderboard
    }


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

    # Compute ranking among its category and nationally for the latest year
    latest_fin = financials[0] if financials else None
    rank_overall = None
    rank_category = None

    if latest_fin and latest_fin.get("revenue"):
        rev = latest_fin["revenue"]
        yr = latest_fin["financial_year"]

        cur.execute("""
            SELECT COUNT(*) + 1 FROM financial_records f
            WHERE f.financial_year = ? AND f.revenue > ?
        """, (yr, rev))
        rank_overall = cur.fetchone()[0]

        cur.execute("""
            SELECT COUNT(*) + 1 FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE f.financial_year = ? AND c.category_id = ? AND f.revenue > ?
        """, (yr, company["category_id"], rev))
        rank_category = cur.fetchone()[0]

    return {
        "company": company,
        "latest_financial": latest_fin,
        "historical_financials": financials,
        "rank_overall": rank_overall,
        "rank_category": rank_category
    }
