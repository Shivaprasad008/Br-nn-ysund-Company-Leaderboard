"""
Platform metrics, pipeline run logs, and data quality overview endpoints.
"""
from fastapi import APIRouter, Depends
from typing import Dict, Any, Optional
import sqlite3

from backend.database import get_db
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

    # Find top company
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

    cur.execute("SELECT COUNT(DISTINCT category_id) FROM companies")
    cat_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE financial_year > 0")
    total_fin_records = cur.fetchone()[0] or 0

    return StatsResponse(
        total_companies=total_comps,
        total_financial_records=total_fin_records,
        total_records=total_fin_records,
        total_revenue_nok=total_rev,
        categories_count=cat_count,
        latest_reporting_year=latest_yr,
        top_company=top_comp
    )


@router.get("/pipeline", response_model=PipelineStatusResponse)
def get_pipeline_status(db: sqlite3.Connection = Depends(get_db)):
    """Returns data quality counts and latest pipeline execution details."""
    cur = db.cursor()

    cur.execute("SELECT * FROM pipeline_runs ORDER BY started_at DESC LIMIT 1")
    latest_run_row = cur.fetchone()
    latest_run = dict(latest_run_row) if latest_run_row else None

    cur.execute("SELECT COUNT(*) FROM companies")
    total_comps = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE financial_year > 0")
    total_fin = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'valid'")
    valid_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'uncertain'")
    uncertain_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'missing'")
    missing_count = cur.fetchone()[0]

    return PipelineStatusResponse(
        latest_run=latest_run,
        total_companies=total_comps,
        total_financial_records=total_fin,
        valid_records_count=valid_count,
        uncertain_records_count=uncertain_count,
        missing_records_count=missing_count
    )
