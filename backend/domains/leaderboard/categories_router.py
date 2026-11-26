"""
Category endpoints: category listings, summaries, and sector breakdowns.
"""
from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any
import sqlite3

from backend.database import get_db
from backend.schemas import CategoryDetail
from data_pipeline.classify import CategoryClassifier

router = APIRouter(prefix="/api/categories", tags=["Categories"])
classifier = CategoryClassifier()


@router.get("", response_model=List[CategoryDetail])
def list_categories(db: sqlite3.Connection = Depends(get_db)):
    """
    Returns all categories with aggregated metrics: company count, total revenue, and top company.
    """
    categories_cfg = classifier.get_all_categories()
    cur = db.cursor()

    result = []
    for cat in categories_cfg:
        cat_id = cat["id"]

        # Count companies
        cur.execute("SELECT COUNT(*) FROM companies WHERE category_id = ?", (cat_id,))
        comp_count = cur.fetchone()[0]

        # Total revenue & top company using normalized NOK
        cur.execute("""
            WITH latest_finances AS (
                SELECT COALESCE(f.revenue_nok, f.revenue) AS rev_nok, c.name,
                       ROW_NUMBER() OVER (
                           PARTITION BY f.org_number
                           ORDER BY f.financial_year DESC,
                                    COALESCE(f.revenue_nok, f.revenue) DESC
                       ) as rn
                FROM financial_records f
                JOIN companies c ON c.org_number = f.org_number
                WHERE c.category_id = ?
                  AND COALESCE(f.revenue_nok, f.revenue) > 0
                  AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
            )
            SELECT SUM(rev_nok), MAX(rev_nok)
            FROM latest_finances
            WHERE rn = 1
        """, (cat_id,))
        stats = cur.fetchone()
        tot_rev = stats[0] or 0.0

        # Find top company name
        cur.execute("""
            WITH latest_finances AS (
                SELECT COALESCE(f.revenue_nok, f.revenue) AS rev_nok, c.name,
                       ROW_NUMBER() OVER (
                           PARTITION BY f.org_number
                           ORDER BY f.financial_year DESC,
                                    COALESCE(f.revenue_nok, f.revenue) DESC
                       ) as rn
                FROM financial_records f
                JOIN companies c ON c.org_number = f.org_number
                WHERE c.category_id = ?
                  AND COALESCE(f.revenue_nok, f.revenue) > 0
                  AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
            )
            SELECT name FROM latest_finances
            WHERE rn = 1
            ORDER BY rev_nok DESC
            LIMIT 1
        """, (cat_id,))
        top_comp = cur.fetchone()
        top_name = top_comp[0] if top_comp else None

        result.append(CategoryDetail(
            id=cat_id,
            name=cat["name"],
            slug=cat.get("slug", cat_id),
            description=cat.get("description", ""),
            icon=cat.get("icon"),
            nace_prefixes=cat.get("nace_prefixes", []),
            company_count=comp_count,
            total_revenue=tot_rev,
            top_company_name=top_name
        ))

    return result


@router.get("/{category_id}", response_model=CategoryDetail)
def get_category(category_id: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns details and statistics for a specific category."""
    cat = classifier.get_category_by_id(category_id)
    if not cat:
        raise HTTPException(status_code=404, detail="Category not found")

    cur = db.cursor()
    cur.execute("SELECT COUNT(*) FROM companies WHERE category_id = ?", (cat["id"],))
    comp_count = cur.fetchone()[0]

    cur.execute("""
        WITH latest_finances AS (
            SELECT COALESCE(f.revenue_nok, f.revenue) AS rev_nok, c.name,
                   ROW_NUMBER() OVER (
                       PARTITION BY f.org_number
                       ORDER BY f.financial_year DESC,
                                COALESCE(f.revenue_nok, f.revenue) DESC
                   ) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE c.category_id = ?
              AND COALESCE(f.revenue_nok, f.revenue) > 0
              AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        )
        SELECT SUM(rev_nok) FROM latest_finances WHERE rn = 1
    """, (cat["id"],))
    tot_rev = cur.fetchone()[0] or 0.0

    cur.execute("""
        WITH latest_finances AS (
            SELECT COALESCE(f.revenue_nok, f.revenue) AS rev_nok, c.name,
                   ROW_NUMBER() OVER (
                       PARTITION BY f.org_number
                       ORDER BY f.financial_year DESC,
                                COALESCE(f.revenue_nok, f.revenue) DESC
                   ) as rn
            FROM financial_records f
            JOIN companies c ON c.org_number = f.org_number
            WHERE c.category_id = ?
              AND COALESCE(f.revenue_nok, f.revenue) > 0
              AND COALESCE(f.validation_status, 'verified') NOT IN ('incomparable', 'superseded', 'invalid', 'missing', 'extraction_error')
        )
        SELECT name FROM latest_finances WHERE rn = 1 ORDER BY rev_nok DESC LIMIT 1
    """, (cat["id"],))
    top_comp = cur.fetchone()

    return CategoryDetail(
        id=cat["id"],
        name=cat["name"],
        slug=cat.get("slug", cat["id"]),
        description=cat.get("description", ""),
        icon=cat.get("icon"),
        nace_prefixes=cat.get("nace_prefixes", []),
        company_count=comp_count,
        total_revenue=tot_rev,
        top_company_name=top_comp[0] if top_comp else None
    )
