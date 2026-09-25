"""Platform metrics, pipeline run logs, and data quality overview endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends
from typing import Dict, Any, Optional
import sqlite3

from backend.core.database import get_db
from backend.schemas import StatsResponse, PipelineStatusResponse

router = APIRouter(prefix="/api/stats", tags=["Stats & Methodology"])


@router.get("/summary", response_model=StatsResponse)
def get_platform_summary(db: sqlite3.Connection = Depends(get_db)):
    """Provides high-level platform summary metrics."""
    cur = db.cursor()

    cur.execute("SELECT COUNT(*) FROM companies")
    total_comps = cur.fetchone()[0]

    cur.execute("""
        WITH latest_finances AS (
            SELECT f.revenue, f.financial_year, c.name, c.org_number,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue DESC) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE f.revenue IS NOT NULL AND f.revenue > 0
        )
        SELECT SUM(revenue), MAX(financial_year)
        FROM latest_finances
        WHERE rn = 1
    """)
    sum_row = cur.fetchone()
    total_rev = sum_row[0] or 0.0
    latest_yr = sum_row[1]

    cur.execute("""
        WITH latest_finances AS (
            SELECT f.revenue, f.currency, f.financial_year, c.name, c.org_number,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue DESC) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE f.revenue IS NOT NULL AND f.revenue > 0
        )
        SELECT name, org_number, revenue, currency, financial_year
        FROM latest_finances
        WHERE rn = 1
        ORDER BY revenue DESC
        LIMIT 1
    """)
    top_row = cur.fetchone()
    top_comp = None
    if top_row:
        top_comp = {
            "name": top_row["name"],
            "org_number": top_row["org_number"],
            "revenue": top_row["revenue"],
            "currency": top_row["currency"],
            "year": top_row["financial_year"]
        }

    cur.execute("SELECT COUNT(*) FROM financial_records")
    total_fin_records = cur.fetchone()[0]

    cur.execute("SELECT COUNT(DISTINCT category_id) FROM companies WHERE category_id IS NOT NULL")
    cats_count = cur.fetchone()[0]

    return StatsResponse(
        total_companies=total_comps,
        total_financial_records=total_fin_records,
        total_revenue_nok=total_rev,
        categories_count=cats_count,
        latest_reporting_year=latest_yr,
        top_company=top_comp
    )


@router.get("/pipeline-runs", response_model=PipelineStatusResponse)
def get_pipeline_runs(db: sqlite3.Connection = Depends(get_db)):
    """Returns history of data pipeline ingestion jobs and quality metrics."""
    cur = db.cursor()
    cur.execute("""
        SELECT *
        FROM pipeline_runs
        ORDER BY started_at DESC
        LIMIT 10
    """)
    runs = [dict(r) for r in cur.fetchall()]

    return PipelineStatusResponse(
        total_runs=len(runs),
        latest_run=runs[0] if runs else None,
        recent_runs=runs
    )


@router.get("/quality-distribution")
def get_quality_distribution(db: sqlite3.Connection = Depends(get_db)):
    """Breakdown of financial records by quality status (valid, uncertain, missing, error)."""
    cur = db.cursor()
    cur.execute("""
        SELECT extraction_status, COUNT(*) as count
        FROM financial_records
        GROUP BY extraction_status
    """)
    dist = {r["extraction_status"]: r["count"] for r in cur.fetchall()}

    cur.execute("""
        SELECT COUNT(*)
        FROM companies c
        LEFT JOIN financial_records f ON f.org_number = c.org_number
        WHERE f.id IS NULL
    """)
    dist["unfiled_companies"] = cur.fetchone()[0]

    return dist


@router.get("/daily-activity")
def get_daily_activity(db: sqlite3.Connection = Depends(get_db)):
    """Provides daily activity telemetry for DailyAnalytics component."""
    cur = db.cursor()
    cur.execute("""
        SELECT e.event_type, e.event_date, e.org_number, c.name as company_name
        FROM company_events e
        JOIN companies c ON c.org_number = e.org_number
        ORDER BY e.event_date DESC, e.id DESC
        LIMIT 10
    """)
    events = [dict(r) for r in cur.fetchall()]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'uncertain'")
    flags_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM ranking_history")
    rank_changes = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records")
    new_records = cur.fetchone()[0]

    cur.execute("SELECT completed_at FROM pipeline_runs ORDER BY started_at DESC LIMIT 1")
    run_row = cur.fetchone()
    last_refresh = run_row[0] if run_row else None

    return {
        "items": events,
        "today_rank_changes": rank_changes,
        "today_new_records": new_records,
        "today_flags": flags_count,
        "last_refresh": last_refresh
    }

