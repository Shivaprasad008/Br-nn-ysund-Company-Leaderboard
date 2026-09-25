"""Company performance series, ranking movements, events, and audit sources endpoints."""
from __future__ import annotations

import sqlite3
from typing import Any
from fastapi import APIRouter, Depends, HTTPException

from backend.core.database import get_db
from backend.domains.imports.service import growth
from data_pipeline.normalize import normalize_org_number

router = APIRouter(prefix="/api/companies", tags=["Companies"])


def _clean_org(org_number: str) -> str:
    clean = normalize_org_number(org_number)
    if not clean:
        raise HTTPException(400, "Invalid 9-digit Norwegian organization number")
    return clean


@router.get("/{org_number}/growth")
def company_growth(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Calculate year-over-year revenue growth for a company."""
    org = _clean_org(org_number)
    rows = db.execute(
        "SELECT financial_year, revenue FROM financial_records WHERE org_number=? ORDER BY financial_year",
        (org,)
    ).fetchall()
    if not rows:
        raise HTTPException(404, "Company not found or no financial records available")
    return {
        "org_number": org,
        "growth": growth([(r["financial_year"], r["revenue"]) for r in rows]),
        "history": [dict(r) for r in rows]
    }


@router.get("/{org_number}/ranking-history")
def ranking_history(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns the historical leaderboard ranking trajectory across reporting periods."""
    org = _clean_org(org_number)
    rows = db.execute(
        "SELECT * FROM ranking_history WHERE org_number=? ORDER BY financial_year DESC, calculated_at DESC",
        (org,)
    ).fetchall()
    return {"org_number": org, "items": [dict(r) for r in rows]}


@router.get("/{org_number}/events")
def company_events(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns chronologically ordered events for this organization."""
    org = _clean_org(org_number)
    rows = db.execute(
        "SELECT * FROM company_events WHERE org_number=? ORDER BY event_date DESC, id DESC",
        (org,)
    ).fetchall()
    return {"org_number": org, "items": [dict(r) for r in rows]}


@router.get("/{org_number}/sources")
def company_sources(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns official registry sources and ingested files referencing this organization."""
    org = _clean_org(org_number)
    rows = db.execute(
        "SELECT * FROM company_sources WHERE org_number=? ORDER BY created_at DESC, id DESC",
        (org,)
    ).fetchall()
    return {"org_number": org, "items": [dict(r) for r in rows]}


@router.get("/{org_number}/performance-series")
def company_performance_series(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """
    Returns time-series financial data for the revenue performance chart.
    Deterministic data points with verified revenue per annual filing.
    """
    org = _clean_org(org_number)
    comp = db.execute("SELECT name, org_number FROM companies WHERE org_number=?", (org,)).fetchone()
    if not comp:
        raise HTTPException(404, "Company not found")

    rows = db.execute("""
        SELECT financial_year, revenue, operating_profit, annual_result,
               currency, extraction_status, account_type,
               source_reference_id, retrieved_at
        FROM financial_records
        WHERE org_number = ?
          AND financial_year > 0
          AND revenue IS NOT NULL
          AND revenue > 0
        ORDER BY financial_year ASC, CASE WHEN account_type='SELSKAP' THEN 0 ELSE 1 END ASC
    """, (org,)).fetchall()

    year_map: dict[int, dict] = {}
    for r in rows:
        yr = r["financial_year"]
        if yr not in year_map:
            year_map[yr] = dict(r)
        elif r["account_type"] == "SELSKAP" and year_map[yr]["account_type"] != "SELSKAP":
            year_map[yr] = dict(r)

    series_rows = sorted(year_map.values(), key=lambda x: x["financial_year"])

    series = []
    for rec in series_rows:
        yr = rec["financial_year"]
        rev = rec["revenue"]
        rank_row = db.execute("""
            SELECT COUNT(*) + 1 as rank FROM financial_records
            WHERE financial_year = ? AND revenue > ? AND revenue IS NOT NULL
        """, (yr, rev)).fetchone()
        rank = rank_row["rank"] if rank_row else None

        series.append({
            "financial_year": yr,
            "revenue": rev,
            "operating_profit": rec.get("operating_profit"),
            "annual_result": rec.get("annual_result"),
            "rank": rank,
            "source_status": rec.get("extraction_status", "unknown"),
            "currency": rec.get("currency", "NOK"),
        })

    currency = series[-1]["currency"] if series else "NOK"
    return {
        "org_number": org,
        "company_name": comp["name"],
        "currency": currency,
        "series": series,
        "data_points": len(series),
    }
