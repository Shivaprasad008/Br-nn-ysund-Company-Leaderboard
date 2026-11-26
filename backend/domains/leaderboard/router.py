"""Leaderboard endpoints: canonical ranking, recent filings, year/municipality lookups."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Optional, List
import sqlite3
import math

from backend.core.database import get_db
from backend.schemas import LeaderboardResponse, LeaderboardItem, RecentFilingItem
from data_pipeline.rank import get_leaderboard, get_recent_filings

router = APIRouter(prefix="/api/leaderboard", tags=["Leaderboard"])


@router.get("", response_model=LeaderboardResponse)
def get_leaderboard_route(
    category_id: Optional[str] = Query(None, description="Category filter (e.g. energy-industrial)"),
    year: Optional[int] = Query(None, description="Financial year for common_year view (e.g. 2024)"),
    municipality: Optional[str] = Query(None, description="Norwegian municipality filter"),
    currency: Optional[str] = Query(None, description="Currency filter (e.g. NOK, USD)"),
    ranking_view: str = Query(
        "latest_available",
        description="'latest_available' (default) or 'common_year' (requires year param)"
    ),
    account_scope: str = Query(
        "entity",
        description="'entity' (SELSKAP preferred, default) or 'group' (KONSERN preferred)"
    ),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(25, ge=1, le=100, description="Items per page"),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Returns the canonical financial leaderboard.

    Ranked by revenue_nok (NOK-normalized revenue) descending.
    All rank badges come from this endpoint — the frontend must NOT recalculate ranks.

    Ranking views:
    - latest_available: best qualifying record per company (mixed years)
    - common_year: only companies with records for the specified year (requires year param)

    Account scopes:
    - entity: prefers SELSKAP (legal entity) accounts — default for main leaderboard
    - group: prefers KONSERN (group consolidated) accounts
    """
    # Validate view/year combination
    if ranking_view == "common_year" and not year:
        raise HTTPException(
            status_code=400,
            detail="ranking_view='common_year' requires a 'year' parameter"
        )

    if ranking_view not in ("latest_available", "common_year"):
        ranking_view = "latest_available"

    if account_scope not in ("entity", "group"):
        account_scope = "entity"

    offset = (page - 1) * page_size
    res = get_leaderboard(
        conn=db,
        category_id=category_id,
        year=year,
        municipality=municipality,
        currency=currency,
        account_scope=account_scope,
        ranking_view=ranking_view,
        limit=page_size,
        offset=offset,
    )

    total_count = res["total_count"]
    total_pages = max(1, math.ceil(total_count / page_size)) if total_count > 0 else 1

    return LeaderboardResponse(
        total_count=total_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        category_id=category_id,
        year=year,
        ranking_view=res.get("ranking_view", ranking_view),
        account_scope=res.get("account_scope", account_scope),
        methodology_version=res.get("methodology_version", "1.1"),
        items=res["items"],
    )


@router.get("/recent-filings")
def get_recent_filings_route(
    category_id: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Returns companies ordered by the most recent financial record retrieval date.

    Filing date does NOT determine financial rank.
    The canonical rank (rank_overall) is shown as supplementary information only.
    """
    offset = (page - 1) * page_size
    res = get_recent_filings(
        conn=db,
        limit=page_size,
        offset=offset,
        category_id=category_id,
    )
    total_pages = max(1, math.ceil(res["total_count"] / page_size))
    return {
        "total_count": res["total_count"],
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
        "items": res["items"],
        "note": "Ordered by retrieval date. Filing date does not determine financial rank.",
    }


@router.get("/years", response_model=List[int])
def get_available_years(db: sqlite3.Connection = Depends(get_db)):
    """Returns all financial years available with valid normalized financial reports."""
    cur = db.cursor()
    cur.execute("""
        SELECT DISTINCT financial_year
        FROM financial_records
        WHERE financial_year > 1990
          AND (
              revenue_nok IS NOT NULL AND revenue_nok > 0
              OR (currency = 'NOK' AND revenue IS NOT NULL AND revenue > 0)
          )
        ORDER BY financial_year DESC
    """)
    rows = cur.fetchall()
    return [r[0] for r in rows if r[0] is not None]


@router.get("/municipalities", response_model=List[str])
def get_available_municipalities(db: sqlite3.Connection = Depends(get_db)):
    """Returns all unique municipalities where registered companies have office locations."""
    cur = db.cursor()
    cur.execute("""
        SELECT DISTINCT municipality
        FROM companies
        WHERE municipality IS NOT NULL AND municipality != ''
        ORDER BY municipality ASC
    """)
    rows = cur.fetchall()
    return [r[0] for r in rows if r[0] is not None]


@router.get("/data-quality")
@router.get("/audit-report")
def get_data_quality(db: sqlite3.Connection = Depends(get_db)):
    """
    Returns a comprehensive data quality audit report identifying:
    - Incorrect displayed ranks and corrections
    - Missing financial years
    - Incompatible accounting metrics
    - Currency and unit errors
    - Duplicate and superseded records
    - Entity/group scope mismatches
    - Records awaiting manual verification
    """
    from data_pipeline.rank import get_data_quality_report
    return get_data_quality_report(db)


@router.get("/why-rank/{org_number}")
def get_why_rank_explanation(
    org_number: str,
    ranking_view: str = Query("latest_available"),
    account_scope: str = Query("entity"),
    year: Optional[int] = Query(None),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Returns exact, explainable ranking calculation details for a company.
    Provides verifiable mathematical and statutory breakdown without LLM hallucination.
    """
    from data_pipeline.normalize import normalize_org_number
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid organization number")

    cur = db.cursor()
    # Fetch company
    cur.execute("SELECT * FROM companies WHERE org_number = ?", (clean_org,))
    comp = cur.fetchone()
    if not comp:
        raise HTTPException(status_code=404, detail="Company not found")

    # Fetch financial record matching scope and view
    account_type = "KONSERN" if account_scope == "group" else "SELSKAP"
    if ranking_view == "common_year" and year:
        cur.execute("""
            SELECT * FROM financial_records
            WHERE org_number = ? AND account_type = ? AND financial_year = ?
        """, (clean_org, account_type, year))
    else:
        cur.execute("""
            SELECT * FROM financial_records
            WHERE org_number = ? AND account_type = ?
            ORDER BY financial_year DESC LIMIT 1
        """, (clean_org, account_type))

    fin = cur.fetchone()
    if not fin:
        return {
            "eligible_for_ranking": False,
            "exclusion_reason": f"No {account_type} financial accounts filed for requested view ({ranking_view}).",
            "company": dict(comp),
            "record": None,
            "rank": None,
            "methodology_version": "1.1"
        }

    fin_dict = dict(fin)
    val_status = fin_dict.get("validation_status", "verified")
    rev_nok = fin_dict.get("revenue_nok")

    if val_status in ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error') or not rev_nok or rev_nok <= 0:
        return {
            "eligible_for_ranking": False,
            "exclusion_reason": fin_dict.get("uncertainty_reason") or f"Record validation status is '{val_status}'.",
            "validation_status": val_status,
            "company": dict(comp),
            "record": fin_dict,
            "rank": None,
            "methodology_version": "1.1"
        }

    # Calculate exact canonical rank
    cur.execute(f"""
        WITH eligible_set AS (
            SELECT org_number, revenue_nok,
                   ROW_NUMBER() OVER (
                       PARTITION BY org_number
                       ORDER BY financial_year DESC, revenue_nok DESC
                   ) as rn
            FROM financial_records
            WHERE account_type = ?
              AND revenue_nok IS NOT NULL AND revenue_nok > 0
              AND COALESCE(validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
              {f"AND financial_year = {year}" if ranking_view == 'common_year' and year else ""}
        )
        SELECT COUNT(*) + 1
        FROM eligible_set
        WHERE rn = 1 AND revenue_nok > ?
    """, (account_type, rev_nok))
    rank = cur.fetchone()[0]

    return {
        "eligible_for_ranking": True,
        "rank": rank,
        "active_ranking_view": ranking_view,
        "account_scope": account_scope,
        "financial_year": fin_dict.get("financial_year"),
        "period_start": fin_dict.get("period_start"),
        "period_end": fin_dict.get("period_end"),
        "metric_definition": "Operating Revenue (sumDriftsinntekter) under Norwegian GAAP / IFRS",
        "original_amount": fin_dict.get("revenue"),
        "original_currency": fin_dict.get("currency", "NOK"),
        "exchange_rate": fin_dict.get("exchange_rate_to_nok"),
        "exchange_rate_source": fin_dict.get("exchange_rate_source"),
        "exchange_rate_method": fin_dict.get("exchange_rate_method", "income_statement_period_average"),
        "normalized_revenue_nok": rev_nok,
        "operating_profit": fin_dict.get("operating_profit"),
        "validation_status": val_status,
        "official_source_reference": fin_dict.get("source_reference_id") or f"regnskapsregisteret/{clean_org}",
        "methodology_version": "1.1",
        "company": dict(comp),
    }
