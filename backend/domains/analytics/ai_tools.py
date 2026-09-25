"""Deterministic database grounding tools for AI assistant and financial analysis.

These tools read directly from SQLite and never synthesize or fabricate figures.
All factual statements in the AI assistant are grounded on data returned here.
"""
from __future__ import annotations

import re
import sqlite3
from typing import Any, Optional

from data_pipeline.normalize import normalize_org_number
from data_pipeline.rank import get_company_profile


def format_amount(value: Any, currency: str | None) -> str:
    """Format numeric financial amounts with units (B, M, or thousands)."""
    if value is None:
        return "Not Available"
    unit = currency or "NOK"
    amount = float(value)
    if abs(amount) >= 1_000_000_000:
        return f"{amount / 1_000_000_000:.3f}B {unit}"
    if abs(amount) >= 1_000_000:
        return f"{amount / 1_000_000:.2f}M {unit}"
    return f"{amount:,.0f} {unit}"


def display_field(value: Any, suffix: str = "", prefix: str = "") -> str:
    """Safely format nullable fields for display."""
    return "Not Available" if value is None else f"{prefix}{value}{suffix}"


def query_leaderboard_rows(
    db: sqlite3.Connection, limit: int = 10, category: str | None = None
) -> list[dict[str, Any]]:
    """Fetch top ranked companies ordered by verified operating revenue."""
    category_clause = "AND LOWER(c.category_name) LIKE ?" if category else ""
    params: list[Any] = [f"%{category.lower()}%"] if category else []
    rows = db.execute(f"""
        WITH latest AS (
            SELECT f.*, ROW_NUMBER() OVER (
                PARTITION BY f.org_number
                ORDER BY f.financial_year DESC,
                         CASE WHEN f.account_type = 'SELSKAP' THEN 0 ELSE 1 END,
                         f.revenue DESC
            ) AS rn
            FROM financial_records f
            WHERE f.revenue IS NOT NULL AND f.revenue > 0
        )
        SELECT c.org_number, c.name, c.category_name, c.city, c.municipality,
               l.revenue, l.currency, l.financial_year, l.extraction_status,
               l.operating_profit
        FROM latest l JOIN companies c ON c.org_number = l.org_number
        WHERE l.rn = 1 {category_clause}
        ORDER BY l.revenue DESC
        LIMIT ?
    """, params + [limit]).fetchall()
    return [dict(row) for row in rows]


def search_companies_db(
    db: sqlite3.Connection, query: str, limit: int = 5
) -> list[dict[str, Any]]:
    """Search companies by name, org_number, city, or NACE using FTS5 + fallback."""
    q = query.strip()
    if re.match(r"^\d{9}$", q):
        row = db.execute("""
            SELECT c.*, f.revenue, f.currency, f.financial_year, f.extraction_status
            FROM companies c
            LEFT JOIN (
                SELECT org_number, revenue, currency, financial_year, extraction_status,
                       ROW_NUMBER() OVER (PARTITION BY org_number ORDER BY financial_year DESC) as rn
                FROM financial_records WHERE revenue IS NOT NULL AND revenue > 0
            ) f ON f.org_number = c.org_number AND f.rn = 1
            WHERE c.org_number = ?
        """, (q,)).fetchone()
        return [dict(row)] if row else []

    try:
        rows = db.execute("""
            SELECT c.*, f.revenue, f.currency, f.financial_year, f.extraction_status
            FROM companies_fts fts
            JOIN companies c ON c.org_number = fts.org_number
            LEFT JOIN (
                SELECT org_number, revenue, currency, financial_year, extraction_status,
                       ROW_NUMBER() OVER (PARTITION BY org_number ORDER BY financial_year DESC) as rn
                FROM financial_records WHERE revenue IS NOT NULL AND revenue > 0
            ) f ON f.org_number = c.org_number AND f.rn = 1
            WHERE companies_fts MATCH ?
            ORDER BY f.revenue DESC NULLS LAST
            LIMIT ?
        """, (q + "*", limit)).fetchall()
        if rows:
            return [dict(r) for r in rows]
    except Exception:
        pass

    pat = f"%{q}%"
    rows = db.execute("""
        SELECT c.*, f.revenue, f.currency, f.financial_year, f.extraction_status
        FROM companies c
        LEFT JOIN (
            SELECT org_number, revenue, currency, financial_year, extraction_status,
                   ROW_NUMBER() OVER (PARTITION BY org_number ORDER BY financial_year DESC) as rn
            FROM financial_records WHERE revenue IS NOT NULL AND revenue > 0
        ) f ON f.org_number = c.org_number AND f.rn = 1
        WHERE c.name LIKE ? OR c.city LIKE ? OR c.municipality LIKE ?
        ORDER BY f.revenue DESC NULLS LAST
        LIMIT ?
    """, (pat, pat, pat, limit)).fetchall()
    return [dict(r) for r in rows]


def get_biggest_movers(db: sqlite3.Connection, limit: int = 5) -> dict[str, Any]:
    """Returns top revenue gainers and losers based on year-over-year change."""
    rows = db.execute("""
        SELECT c.org_number, c.name, c.category_name, c.city,
               curr.revenue AS curr_revenue, curr.financial_year AS curr_year,
               curr.currency,
               prev.revenue AS prev_revenue, prev.financial_year AS prev_year
        FROM companies c
        JOIN financial_records curr ON curr.org_number = c.org_number
        JOIN financial_records prev ON prev.org_number = c.org_number
            AND prev.financial_year = curr.financial_year - 1
            AND prev.account_type = curr.account_type
        WHERE curr.revenue IS NOT NULL AND curr.revenue > 0
          AND prev.revenue IS NOT NULL AND prev.revenue > 0
          AND curr.account_type = 'SELSKAP'
          AND curr.financial_year = (
              SELECT MAX(financial_year) FROM financial_records WHERE org_number = c.org_number
          )
        ORDER BY ((curr.revenue - prev.revenue) / ABS(prev.revenue)) DESC
    """).fetchall()

    movers = []
    for r in rows:
        if r["prev_revenue"] and r["prev_revenue"] != 0:
            growth_pct = ((r["curr_revenue"] - r["prev_revenue"]) / abs(r["prev_revenue"])) * 100
            movers.append({
                "org_number": r["org_number"],
                "name": r["name"],
                "category_name": r["category_name"],
                "city": r["city"],
                "curr_revenue": r["curr_revenue"],
                "curr_year": r["curr_year"],
                "prev_revenue": r["prev_revenue"],
                "prev_year": r["prev_year"],
                "currency": r["currency"],
                "growth_pct": round(growth_pct, 2),
            })

    movers_sorted = sorted(movers, key=lambda x: x["growth_pct"], reverse=True)
    return {
        "top_gainers": movers_sorted[:limit],
        "top_losers": movers_sorted[-limit:][::-1] if len(movers_sorted) >= limit else [],
    }


def get_company_context(db: sqlite3.Connection, org_number: str) -> dict[str, Any]:
    """Assemble verified company context for AI grounding."""
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        return {}
    profile = get_company_profile(db, clean_org)
    if not profile:
        return {}
    company = profile["company"]
    latest = profile["latest_financial"] or {}
    history = profile["historical_financials"]
    previous = history[1] if len(history) > 1 else None
    revenue_growth = None
    profit_growth = None
    if previous and previous.get("revenue") not in (None, 0) and latest.get("revenue") is not None:
        revenue_growth = round((latest["revenue"] - previous["revenue"]) / abs(previous["revenue"]) * 100, 2)
    if previous and previous.get("operating_profit") not in (None, 0) and latest.get("operating_profit") is not None:
        profit_growth = round((latest["operating_profit"] - previous["operating_profit"]) / abs(previous["operating_profit"]) * 100, 2)
    return {
        "company": {
            "name": company.get("name"),
            "org_number": clean_org,
            "status": "Bankrupt" if company.get("is_bankrupt") else ("In liquidation" if company.get("is_in_liquidation") else "Active"),
            "organization_form": company.get("org_form_name") or company.get("org_form_code"),
            "nace_code": company.get("nace_code"),
            "industry": company.get("nace_description") or company.get("category_name"),
            "category": company.get("category_name"),
            "business_description": company.get("nace_description"),
            "address": company.get("address"),
            "postal_code": company.get("postal_code"),
            "city": company.get("city"),
            "municipality": company.get("municipality"),
            "county": company.get("county"),
            "country": "Norway",
            "website": company.get("website"),
            "registration_date": company.get("registration_date"),
            "employees": company.get("employee_count") if company.get("employee_count") else None,
        },
        "financials": {
            "year": latest.get("financial_year"),
            "currency": latest.get("currency"),
            "revenue": latest.get("revenue"),
            "operating_profit": latest.get("operating_profit"),
            "annual_result": latest.get("annual_result"),
            "status": latest.get("extraction_status"),
            "uncertainty_reason": latest.get("uncertainty_reason"),
        },
        "ranking": {"national_rank": profile.get("rank_overall"), "sector_rank": profile.get("rank_category")},
        "growth": {"revenue": revenue_growth, "profit": profit_growth},
        "history": history[:5],
        "sources": [
            {"type": "Official BRREG", "reference": f"https://data.brreg.no/enhetsregisteret/api/enheter/{clean_org}"},
            {"type": "Official BRREG", "reference": f"https://data.brreg.no/regnskapsregisteret/regnskap/{clean_org}"},
        ],
    }
