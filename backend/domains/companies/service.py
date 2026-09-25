"""Company profile and search business logic."""
from __future__ import annotations

import sqlite3
from typing import Optional, List, Dict, Any

from data_pipeline.normalize import normalize_org_number, normalize_search_text
from data_pipeline.rank import get_company_profile
from backend.schemas import SearchResultItem


def fetch_company_profile(conn: sqlite3.Connection, org_number: str) -> Optional[Dict[str, Any]]:
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        return None
    return get_company_profile(conn=conn, org_number=clean_org)


def search_companies_service(
    conn: sqlite3.Connection, query_str: str, limit: int = 15
) -> List[SearchResultItem]:
    query_str = query_str.strip()
    if not query_str:
        return []

    cur = conn.cursor()
    clean_digits = normalize_org_number(query_str) or query_str.replace(" ", "")
    is_numeric = clean_digits.isdigit()

    if is_numeric:
        cur.execute("""
            WITH latest_finances AS (
                SELECT f.org_number, f.revenue, f.financial_year, f.currency,
                       ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue DESC) as rn
                FROM financial_records f
                WHERE f.revenue IS NOT NULL AND f.revenue > 0
            )
            SELECT c.org_number, c.name, c.category_id, c.category_name,
                   c.municipality, c.city, c.nace_code,
                   lf.revenue, lf.financial_year, lf.currency
            FROM companies c
            LEFT JOIN latest_finances lf ON lf.org_number = c.org_number AND lf.rn = 1
            WHERE c.org_number LIKE ?
            LIMIT ?
        """, (f"%{clean_digits}%", limit))
        rows = cur.fetchall()
        if rows:
            return [
                SearchResultItem(
                    org_number=r["org_number"],
                    name=r["name"],
                    category_id=r["category_id"],
                    category_name=r["category_name"],
                    municipality=r["municipality"],
                    city=r["city"],
                    nace_code=r["nace_code"],
                    latest_revenue=r["revenue"],
                    latest_year=r["financial_year"],
                    currency=r["currency"] or "NOK"
                )
                for r in rows
            ]

    norm_query = f"%{normalize_search_text(query_str)}%"
    cur.execute("""
        WITH latest_finances AS (
            SELECT f.org_number, f.revenue, f.financial_year, f.currency,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue DESC) as rn
            FROM financial_records f
            WHERE f.revenue IS NOT NULL AND f.revenue > 0
        )
        SELECT c.org_number, c.name, c.category_id, c.category_name,
               c.municipality, c.city, c.nace_code,
               lf.revenue, lf.financial_year, lf.currency
            FROM companies c
        LEFT JOIN latest_finances lf ON lf.org_number = c.org_number AND lf.rn = 1
        WHERE c.name_normalized LIKE ?
           OR c.municipality LIKE ?
           OR c.city LIKE ?
        ORDER BY CASE WHEN lf.revenue IS NOT NULL THEN 0 ELSE 1 END, lf.revenue DESC
        LIMIT ?
    """, (norm_query, f"%{query_str}%", f"%{query_str}%", limit))

    rows = cur.fetchall()
    return [
        SearchResultItem(
            org_number=r["org_number"],
            name=r["name"],
            category_id=r["category_id"],
            category_name=r["category_name"],
            municipality=r["municipality"],
            city=r["city"],
            nace_code=r["nace_code"],
            latest_revenue=r["revenue"],
            latest_year=r["financial_year"],
            currency=r["currency"] or "NOK"
        )
        for r in rows
    ]
