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
    """Provides high-level platform summary metrics calculated from actual database records."""
    cur = db.cursor()

    cur.execute("SELECT COUNT(*) FROM companies")
    total_comps = cur.fetchone()[0]

    # Use revenue_nok for NOK-normalized totals; fallback to NOK revenue where available
    cur.execute("""
        WITH latest_finances AS (
            SELECT
                f.org_number,
                COALESCE(f.revenue_nok, CASE WHEN f.currency = 'NOK' THEN f.revenue ELSE NULL END) AS rev_nok,
                f.financial_year,
                c.name,
                ROW_NUMBER() OVER (
                    PARTITION BY f.org_number
                    ORDER BY f.financial_year DESC,
                             CASE WHEN f.account_type = 'SELSKAP' THEN 0 ELSE 1 END,
                             COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) DESC
                ) AS rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) > 0
        )
        SELECT SUM(rev_nok), MAX(financial_year)
        FROM latest_finances
        WHERE rn = 1
    """)
    sum_row = cur.fetchone()
    total_rev = sum_row[0] or 0.0
    latest_yr = sum_row[1]

    # Top company by NOK-normalized revenue
    cur.execute("""
        WITH latest_finances AS (
            SELECT
                f.org_number,
                f.currency,
                f.financial_year,
                f.revenue,
                COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) AS rev_nok,
                c.name,
                ROW_NUMBER() OVER (
                    PARTITION BY f.org_number
                    ORDER BY f.financial_year DESC,
                             CASE WHEN f.account_type='SELSKAP' THEN 0 ELSE 1 END,
                             COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) DESC
                ) AS rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE COALESCE(f.revenue_nok, CASE WHEN f.currency='NOK' THEN f.revenue ELSE NULL END) > 0
        )
        SELECT name, org_number, revenue, rev_nok, currency, financial_year
        FROM latest_finances
        WHERE rn = 1
        ORDER BY rev_nok DESC
        LIMIT 1
    """)
    top_row = cur.fetchone()
    top_comp = None
    if top_row:
        top_comp = {
            "name": top_row["name"],
            "org_number": top_row["org_number"],
            "revenue": top_row["revenue"],
            "revenue_nok": top_row["rev_nok"],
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

    cur.execute("SELECT COUNT(*) FROM companies")
    total_companies = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records")
    total_fin = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'valid'")
    valid_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'uncertain'")
    uncertain_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE extraction_status = 'missing'")
    missing_count = cur.fetchone()[0]

    return PipelineStatusResponse(
        latest_run=runs[0] if runs else None,
        recent_runs=runs,
        total_runs=len(runs),
        total_companies=total_companies,
        total_financial_records=total_fin,
        valid_records_count=valid_count,
        uncertain_records_count=uncertain_count,
        missing_records_count=missing_count,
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


@router.get("/analytics")
def get_platform_analytics(db: sqlite3.Connection = Depends(get_db)):
    """
    Comprehensive statutory financial visualizations and aggregations for the Financial Insights page.
    Includes full disclosures: metric, financial year, currency, included count, exclusions, and source.
    """
    cur = db.cursor()

    # 1. Revenue by Industry (SELSKAP accounts to avoid group double-counting)
    cur.execute("""
        WITH latest_finances AS (
            SELECT f.org_number, f.revenue_nok, f.operating_profit, c.category_id, c.category_name,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue_nok DESC) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE f.account_type = 'SELSKAP'
              AND f.revenue_nok IS NOT NULL AND f.revenue_nok > 0
              AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        )
        SELECT category_id, category_name,
               SUM(revenue_nok) as total_rev_nok,
               COUNT(*) as company_count,
               AVG(CASE WHEN revenue_nok > 0 AND operating_profit IS NOT NULL THEN (operating_profit / revenue_nok) * 100.0 ELSE NULL END) as avg_margin
        FROM latest_finances
        WHERE rn = 1
        GROUP BY category_id, category_name
        ORDER BY total_rev_nok DESC
    """)
    revenue_by_industry = [
        {
            "category_id": r[0],
            "category_name": r[1] or r[0],
            "total_revenue_nok": r[2] or 0.0,
            "company_count": r[3] or 0,
            "avg_margin_pct": round(r[4], 1) if r[4] is not None else 0.0
        }
        for r in cur.fetchall()
    ]

    # 2. Company Distribution by Municipality
    cur.execute("""
        WITH latest_finances AS (
            SELECT f.org_number, f.revenue_nok, c.municipality,
                   ROW_NUMBER() OVER (PARTITION BY f.org_number ORDER BY f.financial_year DESC, f.revenue_nok DESC) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE f.account_type = 'SELSKAP'
              AND f.revenue_nok IS NOT NULL AND f.revenue_nok > 0
              AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        )
        SELECT COALESCE(municipality, 'Unknown') as muni,
               COUNT(*) as count,
               SUM(revenue_nok) as total_rev_nok
        FROM latest_finances
        WHERE rn = 1
        GROUP BY muni
        ORDER BY total_rev_nok DESC
        LIMIT 12
    """)
    companies_by_municipality = [
        {
            "municipality": r[0],
            "count": r[1],
            "total_revenue_nok": r[2] or 0.0
        }
        for r in cur.fetchall()
    ]

    # 3. Comparable Annual Revenue Trends (FY2022 to FY2025)
    cur.execute("""
        SELECT financial_year,
               SUM(revenue_nok) as total_revenue_nok,
               COUNT(DISTINCT org_number) as company_count
        FROM financial_records
        WHERE account_type = 'SELSKAP'
          AND financial_year BETWEEN 2021 AND 2025
          AND revenue_nok IS NOT NULL AND revenue_nok > 0
          AND COALESCE(validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        GROUP BY financial_year
        ORDER BY financial_year ASC
    """)
    annual_revenue_trends = [
        {
            "year": r[0],
            "total_revenue_nok": r[1] or 0.0,
            "company_count": r[2] or 0
        }
        for r in cur.fetchall()
    ]

    # 4. Profitability Distribution
    cur.execute("""
        WITH latest_margins AS (
            SELECT (operating_profit / revenue_nok) * 100.0 as margin_pct
            FROM financial_records
            WHERE account_type = 'SELSKAP'
              AND revenue_nok IS NOT NULL AND revenue_nok > 0
              AND operating_profit IS NOT NULL
              AND COALESCE(validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        )
        SELECT
            SUM(CASE WHEN margin_pct < 0 THEN 1 ELSE 0 END) as negative,
            SUM(CASE WHEN margin_pct >= 0 AND margin_pct < 5 THEN 1 ELSE 0 END) as low,
            SUM(CASE WHEN margin_pct >= 5 AND margin_pct < 15 THEN 1 ELSE 0 END) as moderate,
            SUM(CASE WHEN margin_pct >= 15 AND margin_pct < 30 THEN 1 ELSE 0 END) as healthy,
            SUM(CASE WHEN margin_pct >= 30 THEN 1 ELSE 0 END) as high,
            COUNT(*) as total
        FROM latest_margins
    """)
    marg_row = cur.fetchone()
    total_margs = marg_row[5] or 1
    profitability_distribution = [
        {"range": "Negative (<0%)", "count": marg_row[0] or 0, "pct": round(((marg_row[0] or 0) / total_margs) * 100, 1), "color": "#EF4444"},
        {"range": "Low (0%–5%)", "count": marg_row[1] or 0, "pct": round(((marg_row[1] or 0) / total_margs) * 100, 1), "color": "#F59E0B"},
        {"range": "Moderate (5%–15%)", "count": marg_row[2] or 0, "pct": round(((marg_row[2] or 0) / total_margs) * 100, 1), "color": "#3B82F6"},
        {"range": "Healthy (15%–30%)", "count": marg_row[3] or 0, "pct": round(((marg_row[3] or 0) / total_margs) * 100, 1), "color": "#10B981"},
        {"range": "High (>30%)", "count": marg_row[4] or 0, "pct": round(((marg_row[4] or 0) / total_margs) * 100, 1), "color": "#8B5CF6"},
    ]

    # 5. Company Size Distribution (Employees)
    cur.execute("""
        SELECT
            SUM(CASE WHEN employee_count < 10 THEN 1 ELSE 0 END) as micro,
            SUM(CASE WHEN employee_count >= 10 AND employee_count < 50 THEN 1 ELSE 0 END) as small,
            SUM(CASE WHEN employee_count >= 50 AND employee_count < 250 THEN 1 ELSE 0 END) as medium,
            SUM(CASE WHEN employee_count >= 250 THEN 1 ELSE 0 END) as large,
            COUNT(*) as total
        FROM companies
    """)
    size_row = cur.fetchone()
    company_size_distribution = [
        {"tier": "Micro (1–9)", "count": size_row[0] or 0},
        {"tier": "Small (10–49)", "count": size_row[1] or 0},
        {"tier": "Medium (50–249)", "count": size_row[2] or 0},
        {"tier": "Large (250+)", "count": size_row[3] or 0},
    ]

    # Total counts and exclusions for disclosures
    cur.execute("SELECT COUNT(*) FROM companies")
    total_companies = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE COALESCE(validation_status, 'verified') = 'incomparable'")
    incomparable_count = cur.fetchone()[0]

    cur.execute("SELECT COUNT(*) FROM financial_records WHERE COALESCE(validation_status, 'verified') = 'superseded'")
    superseded_count = cur.fetchone()[0]

    return {
        "disclosures": {
            "metric": "Operating Revenue (sumDriftsinntekter) normalized to NOK",
            "currency": "NOK",
            "account_scope": "Legal Entity (SELSKAP) to prevent parent/subsidiary double counting",
            "period": "Annual statutory fiscal reports",
            "source": "Brønnøysundregistrene (Regnskapsregisteret & Enhetsregisteret)",
            "rate_source": "Norges Bank period-average exchange rates",
            "total_enterprises": total_companies,
            "incomparable_excluded": incomparable_count,
            "superseded_excluded": superseded_count,
            "methodology_version": "1.1",
        },
        "revenue_by_industry": revenue_by_industry,
        "companies_by_municipality": companies_by_municipality,
        "annual_revenue_trends": annual_revenue_trends,
        "profitability_distribution": profitability_distribution,
        "company_size_distribution": company_size_distribution,
    }

