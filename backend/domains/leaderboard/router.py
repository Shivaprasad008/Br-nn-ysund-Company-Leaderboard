"""Leaderboard endpoints: dynamic ranking, filtering by category, year, municipality."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query, HTTPException
from typing import Optional, List
import sqlite3
import math

from backend.core.database import get_db
from backend.schemas import LeaderboardResponse, LeaderboardItem
from data_pipeline.rank import get_leaderboard

router = APIRouter(prefix="/api/leaderboard", tags=["Leaderboard"])


@router.get("", response_model=LeaderboardResponse)
def get_leaderboard_route(
    category_id: Optional[str] = Query(None, description="Category filter (e.g. software-it, consulting-professional)"),
    year: Optional[int] = Query(None, description="Financial year (e.g. 2024, 2023)"),
    municipality: Optional[str] = Query(None, description="Norwegian municipality filter (e.g. Oslo, Bergen, Bærum)"),
    currency: Optional[str] = Query(None, description="Currency filter (e.g. NOK, USD)"),
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(25, ge=1, le=100, description="Items per page"),
    db: sqlite3.Connection = Depends(get_db)
):
    offset = (page - 1) * page_size
    res = get_leaderboard(
        conn=db,
        category_id=category_id,
        year=year,
        municipality=municipality,
        currency=currency,
        limit=page_size,
        offset=offset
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
        items=res["items"]
    )


@router.get("/years", response_model=List[int])
def get_available_years(db: sqlite3.Connection = Depends(get_db)):
    """Returns all financial years available in the database with valid financial reports."""
    cur = db.cursor()
    cur.execute("""
        SELECT DISTINCT financial_year
        FROM financial_records
        WHERE financial_year > 1990 AND revenue IS NOT NULL AND revenue > 0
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
