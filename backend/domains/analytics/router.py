"""Company history, comparison, analytics, and AI endpoints.

AI is advisory-only. No ranking, persistence, or data is ever derived from AI output.
All factual answers are grounded in the real SQLite database.
"""
from __future__ import annotations

import hashlib
import json
import logging
import os
import re
import sqlite3
import time
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from backend.database import get_db
from backend.import_service import growth
from data_pipeline.normalize import normalize_org_number
from data_pipeline.rank import get_company_profile

logger = logging.getLogger("analytics")

router = APIRouter(prefix="/api", tags=["Analytics"])

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _org(value: str) -> str:
    clean = normalize_org_number(value)
    if not clean:
        raise HTTPException(400, "Invalid 9-digit Norwegian organization number")
    return clean


def _format_amount(value: Any, currency: str | None) -> str:
    if value is None:
        return "Not Available"
    unit = currency or "NOK"
    amount = float(value)
    if abs(amount) >= 1_000_000_000:
        return f"{amount / 1_000_000_000:.3f}B {unit}"
    if abs(amount) >= 1_000_000:
        return f"{amount / 1_000_000:.2f}M {unit}"
    return f"{amount:,.0f} {unit}"


def _display(value: Any, suffix: str = "", prefix: str = "") -> str:
    return "Not Available" if value is None else f"{prefix}{value}{suffix}"


# ---------------------------------------------------------------------------
# Database Tools (AI uses these — never hallucinates)
# ---------------------------------------------------------------------------

def _leaderboard_rows(db: sqlite3.Connection, limit: int = 10, category: str | None = None) -> list[dict[str, Any]]:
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


def _search_companies_db(db: sqlite3.Connection, query: str, limit: int = 5) -> list[dict[str, Any]]:
    """Search companies by name, org_number, city, or NACE using FTS5 + fallback."""
    q = query.strip()
    # Try org_number exact match first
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

    # FTS search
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

    # LIKE fallback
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


def _get_biggest_movers(db: sqlite3.Connection, limit: int = 5) -> dict[str, Any]:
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


def _company_context(db: sqlite3.Connection, org_number: str) -> dict[str, Any]:
    profile = get_company_profile(db, org_number)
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
            "org_number": org_number,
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
            {"type": "Official BRREG", "reference": f"https://data.brreg.no/enhetsregisteret/api/enheter/{org_number}"},
            {"type": "Official BRREG", "reference": f"https://data.brreg.no/regnskapsregisteret/regnskap/{org_number}"},
        ],
    }


# ---------------------------------------------------------------------------
# Grounded (non-AI) Answers
# ---------------------------------------------------------------------------

def _grounded_answer(question: str, context: dict[str, Any], comparison: dict[str, Any] | None = None) -> str:
    q = question.lower()
    c, f, r, g = context.get("company", {}), context.get("financials", {}), context.get("ranking", {}), context.get("growth", {})
    if not c:
        return "Company information is not available for this query."
    if comparison and (("compar" in q) or ("versus" in q) or (" vs " in q)):
        other = comparison.get("company", {})
        other_fin = comparison.get("financials", {})
        return (f"{c.get('name')} ({c.get('org_number')}) vs {other.get('name')} ({other.get('org_number')}): "
                f"revenue {_display(f.get('revenue'))} {f.get('currency') or ''} vs {_display(other_fin.get('revenue'))} {other_fin.get('currency') or ''}; "
                f"employees {_display(c.get('employees'))} vs {_display(other.get('employees'))}; "
                f"national rank #{r.get('national_rank') or 'N/A'} vs #{comparison.get('ranking', {}).get('national_rank') or 'N/A'}.")
    if "employee" in q or "personnel" in q:
        return f"{c.get('name')} has {_display(c.get('employees'))} employees."
    if "legal form" in q or "organization form" in q:
        return f"{c.get('name')} is registered as {_display(c.get('organization_form'))}."
    if "status" in q or "active" in q or "bankrupt" in q:
        return f"The current registered status for {c.get('name')} is {_display(c.get('status'))}."
    if "registered" in q or "registration" in q:
        return f"{c.get('name')} was registered on {_display(c.get('registration_date'))}."
    if "location" in q or "address" in q or "where" in q:
        return f"{c.get('name')} is located at {_display(c.get('address'))}, {_display(c.get('postal_code'))} {_display(c.get('city') or c.get('municipality'))}, {c.get('country', 'Norway')}."
    if "nace" in q or "industry" in q or "sector" in q or "what does" in q:
        return f"{c.get('name')} operates in {_display(c.get('industry'))} (NACE {_display(c.get('nace_code'))})."
    if "rank" in q:
        national = f"#{r.get('national_rank')}" if r.get("national_rank") is not None else "Not Available"
        sector = f"#{r.get('sector_rank')}" if r.get("sector_rank") is not None else "Not Available"
        return f"{c.get('name')} is ranked {national} nationally and {sector} in its sector."
    if "grow" in q or "change" in q or "increased" in q or "decreased" in q:
        return f"Revenue growth versus the previous available year is {_display(g.get('revenue'), '%')}; operating-profit growth is {_display(g.get('profit'), '%')}."
    if "profit" in q:
        return f"Operating profit was {_display(f.get('operating_profit'))} {f.get('currency') or ''} in {_display(f.get('year'))}."
    if "revenue" in q or "sales" in q:
        return f"Operating revenue was {_display(f.get('revenue'))} {f.get('currency') or ''} in {_display(f.get('year'))}."
    if "quality" in q or "review" in q or "verified" in q:
        status = _display(f.get("status"))
        reason = f" Reason: {f.get('uncertainty_reason')}." if f.get("uncertainty_reason") else ""
        return f"The financial data quality status is {status}.{reason}"
    if "history" in q or "historical" in q or "years" in q:
        years = ", ".join(str(row.get("financial_year")) for row in context.get("history", []) if row.get("financial_year") is not None)
        return f"Available financial history for {c.get('name')} covers: {_display(years)}."
    return (f"Here is the available information for {c.get('name')} ({c.get('org_number')}): "
            f"industry {_display(c.get('industry'))}, location {_display(c.get('city') or c.get('municipality'))}, "
            f"revenue {_display(f.get('revenue'))} {f.get('currency') or ''}, employees {_display(c.get('employees'))}, "
            f"national rank {_display(r.get('national_rank'), prefix='#')}, sector rank {_display(r.get('sector_rank'), prefix='#')}.")


# ---------------------------------------------------------------------------
# OpenAI Integration (optional — graceful fallback if no key)
# ---------------------------------------------------------------------------

def _openai_available() -> bool:
    return bool(os.getenv("OPENAI_API_KEY"))


def _call_openai(system_prompt: str, user_message: str, model: str | None = None) -> str:
    """Call OpenAI API. Returns answer string or raises on failure."""
    try:
        from openai import OpenAI
        client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
        m = model or os.getenv("OPENAI_MODEL", "gpt-4o-mini")
        timeout = float(os.getenv("OPENAI_TIMEOUT_SECONDS", "25"))
        resp = client.chat.completions.create(
            model=m,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_message},
            ],
            max_tokens=600,
            temperature=0.3,
            timeout=timeout,
        )
        answer = resp.choices[0].message.content or ""
        return answer.strip()
    except Exception as exc:
        logger.error("OpenAI call failed: %s", exc, exc_info=True)
        raise


def _build_system_prompt(db_context: str) -> str:
    return f"""You are Norway Company AI — a read-only business intelligence assistant for the Norway Company Revenue Leaderboard.

You ONLY answer based on verified data from Brønnøysundregistrene (BRREG). You NEVER fabricate financial values, rankings, employees, addresses, or historical events.

Current database context:
{db_context}

Rules:
- Always distinguish between OFFICIAL DATA (from BRREG), CALCULATED values, and AI INTERPRETATION.
- If information is unavailable, say "Not Available" — never invent it.
- Rankings are determined by the database, not by you.
- You cannot modify rankings, data, or company information.
- Be concise and factual. Answer in 2-4 sentences for simple questions.
- For comparisons, always show both companies' data side-by-side.
- Never output null, undefined, NaN, or [object Object].
"""


# ---------------------------------------------------------------------------
# Intent Classification
# ---------------------------------------------------------------------------

LEADERBOARD_QUERY_TERMS = [
    "#1", "number one", "number 1", "highest revenue", "largest revenue",
    "top company", "most revenue", "who ranks first", "who is first",
    "best company", "biggest company", "largest company", "who leads",
    "revenue leader", "revenue champion",
]

NAVIGATION_TERMS = [
    "open the leaderboard", "take me to the leaderboard",
    "show me the leaderboard page", "go to leaderboard",
    "navigate to leaderboard",
]

BIGGEST_MOVERS_TERMS = [
    "biggest mover", "biggest change", "most growth", "fastest growing",
    "top growth", "biggest decline", "biggest drop", "biggest increase",
    "who grew", "who declined", "revenue change", "movers",
]

COMPANY_SEARCH_TERMS = [
    "find ", "search ", "look up ", "tell me about ", "show me ",
    "what is ", "who is ", "info on ", "information on ", "details on ",
    "about company", "show company",
]

COMPANY_COMPARISON_TERMS = [
    " vs ", " versus ", "compare ", "comparison between", "difference between",
]

UPLOAD_TERMS = [
    "upload", "import data", "add data", "new data",
]


def _classify_intent(message: str) -> str:
    q = message.lower()

    # Navigation must come first (explicit navigation = navigate)
    if any(term in q for term in NAVIGATION_TERMS):
        return "open_leaderboard"

    # Upload redirect
    if any(term in q for term in UPLOAD_TERMS):
        return "upload_data"

    # Biggest movers
    if any(term in q for term in BIGGEST_MOVERS_TERMS):
        return "biggest_movers"

    # Leaderboard queries (top N, #1, etc.)
    top_count_match = re.search(r"\btop\s+(\d+)\b", q)
    if top_count_match or any(term in q for term in LEADERBOARD_QUERY_TERMS):
        return "leaderboard_query"

    # Company comparison
    if any(term in q for term in COMPANY_COMPARISON_TERMS):
        return "company_comparison"

    # Company search (by name/org number)
    if any(term in q for term in COMPANY_SEARCH_TERMS) or re.search(r"\b\d{9}\b", q):
        return "company_search"

    # Category questions
    category_terms = ["software", "construction", "restaurant", "hospitality", "retail", "consulting",
                      "real estate", "energy", "industrial", "marketing", "media", "technology"]
    if any(term in q for term in category_terms) and ("compan" in q or "sector" in q or "industri" in q or "top" in q):
        return "category_query"

    return "general_question"


# ---------------------------------------------------------------------------
# Response builder helpers
# ---------------------------------------------------------------------------

def _make_response(
    intent: str,
    answer: str,
    data: dict | None = None,
    actions: list | None = None,
    sources: list | None = None,
    session_id: str | None = None,
    request_id: str | None = None,
) -> dict[str, Any]:
    # Contract: answer must never be empty
    if not answer or not answer.strip():
        answer = "I encountered an issue processing your request. Please try again."
        logger.error("Empty answer prevented — request_id=%s intent=%s", request_id, intent)

    return {
        "intent": intent,
        "answer": answer.strip(),
        "data": data or {},
        "actions": actions or [],
        "sources": sources or [{"type": "Official BRREG", "reference": "Regnskapsregisteret & Enhetsregisteret"}],
        "session_id": session_id or intent,
        "request_id": request_id or str(uuid.uuid4()),
    }


# ---------------------------------------------------------------------------
# Pydantic Models
# ---------------------------------------------------------------------------

class DatasetCompareRequest(BaseModel):
    left_import_id: int = Field(gt=0)
    right_import_id: int = Field(gt=0)


class CompanyAIRequest(BaseModel):
    org_number: str
    question: str = Field(min_length=1, max_length=2000)
    compare_org_number: str | None = None


class AIChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    session_id: str | None = None
    context: dict[str, Any] = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# EXISTING ENDPOINTS (preserved)
# ---------------------------------------------------------------------------

@router.get("/companies/{org_number}/growth")
def company_growth(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    org = _org(org_number)
    rows = db.execute("SELECT financial_year,revenue FROM financial_records WHERE org_number=? ORDER BY financial_year", (org,)).fetchall()
    if not rows:
        raise HTTPException(404, "Company not found")
    return {"org_number": org, "growth": growth([(r["financial_year"], r["revenue"]) for r in rows]), "history": [dict(r) for r in rows]}


@router.get("/companies/{org_number}/ranking-history")
def ranking_history(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    org = _org(org_number)
    return {"org_number": org, "items": [dict(r) for r in db.execute("SELECT * FROM ranking_history WHERE org_number=? ORDER BY financial_year DESC, calculated_at DESC", (org,)).fetchall()]}


@router.get("/companies/{org_number}/events")
def company_events(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    org = _org(org_number)
    return {"org_number": org, "items": [dict(r) for r in db.execute("SELECT * FROM company_events WHERE org_number=? ORDER BY event_date DESC, id DESC", (org,)).fetchall()]}


@router.get("/companies/{org_number}/sources")
def company_sources(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    org = _org(org_number)
    return {"org_number": org, "items": [dict(r) for r in db.execute("SELECT * FROM company_sources WHERE org_number=? ORDER BY created_at DESC, id DESC", (org,)).fetchall()]}


# ---------------------------------------------------------------------------
# NEW: Performance Series Endpoint (Section 87)
# ---------------------------------------------------------------------------

@router.get("/companies/{org_number}/performance-series")
def company_performance_series(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """
    Returns the time-series financial data for the stock-style revenue performance graph.
    One point per financial year with verified revenue — never interpolated.
    """
    org = _org(org_number)
    # Check company exists
    comp = db.execute("SELECT name, org_number FROM companies WHERE org_number=?", (org,)).fetchone()
    if not comp:
        raise HTTPException(404, "Company not found")

    # Get all financial records ordered by year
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

    # Deduplicate: prefer SELSKAP over KONSERN per year
    year_map: dict[int, dict] = {}
    for r in rows:
        yr = r["financial_year"]
        if yr not in year_map:
            year_map[yr] = dict(r)
        elif r["account_type"] == "SELSKAP" and year_map[yr]["account_type"] != "SELSKAP":
            year_map[yr] = dict(r)

    series_rows = sorted(year_map.values(), key=lambda x: x["financial_year"])

    # Get national ranks per year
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

    # Determine currency (use most recent record's currency)
    currency = series[-1]["currency"] if series else "NOK"

    return {
        "org_number": org,
        "company_name": comp["name"],
        "currency": currency,
        "series": series,
        "data_points": len(series),
    }


# ---------------------------------------------------------------------------
# NEW: AI Health Endpoint (Section 85)
# ---------------------------------------------------------------------------

@router.get("/ai/health")
def ai_health():
    """Checks AI system health and reports operating mode (hybrid OpenAI or verified database grounding)."""
    if not _openai_available():
        return {
            "ai_available": True,
            "mode": "grounded_db",
            "model": "BRREG Grounded Engine",
            "reason": "Verified BRREG Database Grounding Active (Add OPENAI_API_KEY to backend .env for LLM synthesis)",
        }
    try:
        answer = _call_openai(
            "You are a health check assistant. Reply with exactly: OK",
            "Health check",
            model=os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
        )
        return {
            "ai_available": True,
            "mode": "hybrid_openai",
            "model": os.getenv("OPENAI_MODEL", "gpt-4o-mini"),
            "reason": "OpenAI API is reachable and responding.",
        }
    except Exception as exc:
        return {
            "ai_available": True,
            "mode": "grounded_db",
            "model": "BRREG Grounded Engine",
            "reason": f"OpenAI unavailable ({str(exc)[:60]}). Using verified database intelligence engine.",
        }


# ---------------------------------------------------------------------------
# Dataset Compare
# ---------------------------------------------------------------------------

@router.post("/datasets/compare")
def compare_datasets(payload: DatasetCompareRequest, db: sqlite3.Connection = Depends(get_db)):
    for import_id in (payload.left_import_id, payload.right_import_id):
        if not db.execute("SELECT 1 FROM imports WHERE id=?", (import_id,)).fetchone():
            raise HTTPException(404, f"Import {import_id} not found")
    left = db.execute("SELECT * FROM import_rows WHERE import_id=?", (payload.left_import_id,)).fetchall()
    right = db.execute("SELECT * FROM import_rows WHERE import_id=?", (payload.right_import_id,)).fetchall()
    left_map = {(r["org_number"], r["financial_year"]): dict(r) for r in left}
    right_map = {(r["org_number"], r["financial_year"]): dict(r) for r in right}
    added, removed, changed = [], [], []
    for key in sorted(set(right_map) - set(left_map)):
        added.append(right_map[key])
    for key in sorted(set(left_map) - set(right_map)):
        removed.append(left_map[key])
    for key in sorted(set(left_map) & set(right_map)):
        differences = {
            field: (left_map[key].get(field), right_map[key].get(field))
            for field in ("company_name", "revenue", "operating_profit", "annual_result", "currency")
            if left_map[key].get(field) != right_map[key].get(field)
        }
        if differences:
            changed.append({"org_number": key[0], "financial_year": key[1], "differences": differences})
    return {"left_import_id": payload.left_import_id, "right_import_id": payload.right_import_id, "added": added, "removed": removed, "changed": changed}


# ---------------------------------------------------------------------------
# Company-specific AI (single company context)
# ---------------------------------------------------------------------------

@router.post("/ai/analyze")
def ai_analyze(payload: dict[str, Any], db: sqlite3.Connection = Depends(get_db)):
    """AI is advisory only; no ranking or persisted data is derived from it."""
    org_number = payload.get("org_number")
    if not org_number:
        return {"available": False, "status": "missing_param", "message": "Missing org_number", "analysis": None}

    try:
        clean_org = _org(str(org_number))
        context = _company_context(db, clean_org)
        if not context:
            return {"available": False, "status": "not_found", "message": "Company not found", "analysis": None}

        c = context.get("company", {})
        f = context.get("financials", {})
        r = context.get("ranking", {})
        g = context.get("growth", {})

        analysis_text = (
            f"Official Performance Analysis for {c.get('name')} ({clean_org}):\n\n"
            f"• Verified Revenue: {_format_amount(f.get('revenue'), f.get('currency'))} ({f.get('year') or 'Latest Reported'})\n"
            f"• Operating Profit: {_format_amount(f.get('operating_profit'), f.get('currency'))}\n"
            f"• National Rank: #{r.get('national_rank', 'N/A')} across Norwegian registered enterprises\n"
            f"• Sector: {c.get('industry', 'N/A')} (Rank #{r.get('sector_rank', 'N/A')} in category)\n"
            f"• Employee Base: {c.get('employees', 'N/A')} registered personnel\n"
            f"• Headquarters: {c.get('city') or c.get('municipality') or 'Norway'}\n"
            f"• Status: Deterministic BRREG statutory accounting data."
        )

        if _openai_available():
            try:
                enhanced = _call_openai(
                    "You are Norway Company AI. Provide a 2-3 sentence executive financial summary based strictly on this verified data. Never fabricate numbers.",
                    analysis_text
                )
                if enhanced and len(enhanced) > 20:
                    analysis_text = enhanced
            except Exception as exc:
                logger.warning("OpenAI enhance in ai_analyze failed: %s", exc)

        return {
            "available": True,
            "status": "online",
            "message": "Analysis generated successfully",
            "analysis": analysis_text,
            "mode": "hybrid_openai" if _openai_available() else "grounded_db"
        }
    except Exception as exc:
        logger.error("ai_analyze error: %s", exc)
        return {"available": False, "status": "error", "message": str(exc), "analysis": None}


@router.post("/ai/company")
def company_ai(payload: CompanyAIRequest, db: sqlite3.Connection = Depends(get_db)):
    """Return a deterministic, read-only answer grounded in one canonical org number."""
    request_id = str(uuid.uuid4())
    org = _org(payload.org_number)
    context = _company_context(db, org)
    if not context:
        raise HTTPException(404, "Company not found")

    comparison = None
    if payload.compare_org_number:
        compare_org = _org(payload.compare_org_number)
        if compare_org == org:
            raise HTTPException(400, "Comparison company must be different")
        comparison = _company_context(db, compare_org)

    # Try OpenAI first, fall back to grounded answer
    answer = ""
    source_types = ["Official BRREG", "Calculated"]
    if _openai_available():
        try:
            db_context_str = json.dumps({
                "company": context.get("company"),
                "financials": context.get("financials"),
                "ranking": context.get("ranking"),
                "growth": context.get("growth"),
                "comparison": comparison,
            }, ensure_ascii=False, default=str)
            answer = _call_openai(_build_system_prompt(db_context_str), payload.question)
            source_types = ["Official BRREG", "Calculated", "AI Interpretation"]
        except Exception as exc:
            logger.warning("OpenAI failed for company AI, using grounded fallback: %s", exc)

    if not answer:
        answer = _grounded_answer(payload.question, context, comparison)

    return {
        "available": True,
        "status": "grounded",
        "org_number": org,
        "context": context,
        "comparison_context": comparison,
        "answer": answer,
        "mutations_allowed": False,
        "source_types": source_types,
        "request_id": request_id,
    }


# ---------------------------------------------------------------------------
# Central AI Chat (global assistant — Section 32-37)
# ---------------------------------------------------------------------------

@router.post("/ai/chat")
def ai_chat(payload: AIChatRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Central AI chat endpoint.
    All factual answers are grounded in the real database.
    OpenAI is used when available and adds natural language framing.
    Ranking is NEVER derived from AI output.
    Response contract: answer field is ALWAYS non-empty.
    """
    request_id = str(uuid.uuid4())
    logger.info("AI chat request_id=%s intent=? message=%r", request_id, payload.message[:80])

    context_dict = payload.context or {}
    org = context_dict.get("company_org_number")

    # Classify intent
    intent = _classify_intent(payload.message)
    logger.info("AI chat request_id=%s classified_intent=%s", request_id, intent)

    # --- Intent: open_leaderboard (navigate only) ---
    if intent == "open_leaderboard":
        return _make_response(
            intent="open_leaderboard",
            answer="Opening the leaderboard for you.",
            actions=[{"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: upload_data ---
    if intent == "upload_data":
        return _make_response(
            intent="upload_data",
            answer="You can upload company data (CSV, XLSX, JSON, PDF) to compare financial performance and update rankings.",
            actions=[{"label": "Upload Company Data", "type": "navigation", "route": "/upload"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: leaderboard_query (answer in chat — NEVER navigate) ---
    if intent == "leaderboard_query":
        category = None
        for candidate in ("software", "it", "construction", "restaurant", "hospitality",
                          "real estate", "retail", "consulting", "energy", "industrial",
                          "marketing", "media"):
            if candidate in payload.message.lower():
                category = candidate
                break

        top_count_match = re.search(r"\btop\s+(\d+)\b", payload.message.lower())
        limit = min(int(top_count_match.group(1)), 20) if top_count_match else 1
        rows = _leaderboard_rows(db, limit=limit, category=category)

        if not rows:
            answer = "No company revenue data is currently available in the dataset. Run the data pipeline to fetch real BRREG data."
            return _make_response(intent="leaderboard_query", answer=answer, session_id=payload.session_id, request_id=request_id)

        if limit == 1:
            row = rows[0]
            scope = f" in the {row['category_name']} sector" if category else ""
            quality_note = " (data needs review)" if row["extraction_status"] == "uncertain" else ""
            raw_answer = (
                f"🏆 The #1 company{scope} by latest available verified operating revenue is "
                f"{row['name']} ({row['org_number']}), with {_format_amount(row['revenue'], row['currency'])} "
                f"in {row['financial_year']}{quality_note}."
            )
            actions = [
                {"label": "View Company Profile", "type": "company", "org_number": row["org_number"]},
                {"label": "View Full Leaderboard", "type": "navigation", "route": "/leaderboard"},
            ]
        else:
            lines = [f"{i}. {r['name']} ({r['org_number']}) — {_format_amount(r['revenue'], r['currency'])} ({r['financial_year']})"
                     for i, r in enumerate(rows, 1)]
            scope = f" in the {category} sector" if category else ""
            raw_answer = f"Top {len(rows)} companies{scope} by operating revenue:\n" + "\n".join(lines)
            actions = [{"label": "View Full Leaderboard", "type": "navigation", "route": "/leaderboard"}]

        # Optionally enhance with OpenAI
        answer = raw_answer
        if _openai_available():
            try:
                enhanced = _call_openai(
                    "You are Norway Company AI. Keep the factual data exactly as given, only rephrase naturally in 2-3 sentences. NEVER change any numbers or company names.",
                    f"Question: {payload.message}\nFactual data: {raw_answer}"
                )
                if enhanced and len(enhanced) > 10:
                    answer = enhanced
            except Exception:
                answer = raw_answer

        return _make_response(
            intent="leaderboard_query",
            answer=answer,
            data={"rows": rows, "category": category},
            actions=actions,
            sources=[{"type": "Official BRREG", "reference": "Regnskapsregisteret"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: biggest_movers ---
    if intent == "biggest_movers":
        movers = _get_biggest_movers(db, limit=5)
        gainers = movers.get("top_gainers", [])
        losers = movers.get("top_losers", [])

        if not gainers and not losers:
            answer = "Not enough multi-year financial data is available to calculate revenue movers yet. Run the data pipeline to fetch more BRREG data."
        else:
            parts = []
            if gainers:
                top_lines = [f"{i}. {r['name']} — +{r['growth_pct']:.1f}% ({_format_amount(r['curr_revenue'], r['currency'])} in {r['curr_year']})"
                             for i, r in enumerate(gainers, 1)]
                parts.append("📈 Biggest Revenue Gainers:\n" + "\n".join(top_lines))
            if losers:
                bot_lines = [f"{i}. {r['name']} — {r['growth_pct']:.1f}% ({_format_amount(r['curr_revenue'], r['currency'])} in {r['curr_year']})"
                             for i, r in enumerate(losers, 1)]
                parts.append("📉 Biggest Revenue Declines:\n" + "\n".join(bot_lines))
            answer = "\n\n".join(parts)

        actions = [{"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"}]
        if gainers:
            actions.insert(0, {"label": f"View {gainers[0]['name']}", "type": "company", "org_number": gainers[0]["org_number"]})

        return _make_response(
            intent="biggest_movers",
            answer=answer,
            data=movers,
            actions=actions,
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: company_search ---
    if intent == "company_search":
        # Extract search query: remove common prefixes
        q = payload.message
        for prefix in ("find ", "search ", "look up ", "tell me about ", "show me ", "info on ",
                        "information on ", "details on ", "what is ", "who is ", "about company "):
            if q.lower().startswith(prefix):
                q = q[len(prefix):]
                break

        results = _search_companies_db(db, q.strip(), limit=5)

        if not results:
            answer = f"I couldn't find any companies matching '{q.strip()}' in the current dataset. Try a different name, city, or organisation number."
            return _make_response(intent="company_search", answer=answer, session_id=payload.session_id, request_id=request_id)

        if len(results) == 1:
            r = results[0]
            ctx = _company_context(db, r["org_number"])
            raw_answer = _grounded_answer(payload.message, ctx)
            actions = [
                {"label": f"Open {r['name']}", "type": "company", "org_number": r["org_number"]},
                {"label": "Analyze", "type": "company_analysis", "org_number": r["org_number"]},
            ]
        else:
            lines = []
            for r in results:
                rev_str = _format_amount(r.get("revenue"), r.get("currency")) if r.get("revenue") else "No financial data"
                lines.append(f"• {r['name']} ({r['org_number']}) — {r.get('category_name', 'Unknown')} — {r.get('city') or r.get('municipality', 'Norway')} — Revenue: {rev_str}")
            raw_answer = f"Found {len(results)} matching companies:\n" + "\n".join(lines)
            actions = [{"label": f"Open {r['name']}", "type": "company", "org_number": r["org_number"]} for r in results[:3]]

        # Optionally enhance with OpenAI
        answer = raw_answer
        if _openai_available():
            try:
                ctx_str = json.dumps({"results": results[:3]}, ensure_ascii=False, default=str)
                enhanced = _call_openai(
                    _build_system_prompt(ctx_str),
                    f"Question: {payload.message}\nDatabase results: {raw_answer}"
                )
                if enhanced and len(enhanced) > 10:
                    answer = enhanced
            except Exception:
                answer = raw_answer

        return _make_response(
            intent="company_search",
            answer=answer,
            data={"results": results},
            actions=actions,
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: company_comparison ---
    if intent == "company_comparison":
        # Try to extract two org numbers from the message
        org_numbers = re.findall(r"\b(\d{9})\b", payload.message)
        companies_found = []
        if len(org_numbers) >= 2:
            for o in org_numbers[:2]:
                ctx = _company_context(db, o)
                if ctx:
                    companies_found.append(ctx)

        if len(companies_found) < 2:
            answer = ("To compare two companies, please provide their 9-digit organisation numbers, "
                      "e.g.: 'Compare 923609016 and 989795848'. "
                      "You can also search for company names first to find their org numbers.")
        else:
            a, b = companies_found[0], companies_found[1]
            raw_answer = _grounded_answer("compare " + payload.message, a, b)
            answer = raw_answer
            if _openai_available():
                try:
                    ctx_str = json.dumps({"company_a": a, "company_b": b}, ensure_ascii=False, default=str)
                    enhanced = _call_openai(_build_system_prompt(ctx_str),
                                           f"Compare these companies: {raw_answer}")
                    if enhanced and len(enhanced) > 10:
                        answer = enhanced
                except Exception:
                    answer = raw_answer

        actions = []
        for ctx in companies_found:
            c = ctx.get("company", {})
            if c.get("org_number"):
                actions.append({"label": f"View {c.get('name', c['org_number'])}", "type": "company", "org_number": c["org_number"]})

        return _make_response(
            intent="company_comparison",
            answer=answer,
            data={"companies": companies_found},
            actions=actions,
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Intent: category_query ---
    if intent == "category_query":
        q_lower = payload.message.lower()
        category = None
        for candidate in ("software", "it", "construction", "restaurant", "hospitality",
                          "real estate", "retail", "consulting", "energy", "industrial", "marketing", "media"):
            if candidate in q_lower:
                category = candidate
                break
        rows = _leaderboard_rows(db, limit=5, category=category)
        if not rows:
            answer = f"No companies found in the '{category}' category in the current dataset."
        else:
            scope = f" in the {category} sector" if category else ""
            lines = [f"{i}. {r['name']} — {_format_amount(r['revenue'], r['currency'])}" for i, r in enumerate(rows, 1)]
            answer = f"Top companies{scope} by revenue:\n" + "\n".join(lines)
        return _make_response(
            intent="category_query",
            answer=answer,
            data={"rows": rows},
            actions=[{"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"}],
            session_id=payload.session_id,
            request_id=request_id,
        )

    # --- Company context (if user is on a company page) ---
    if org:
        try:
            clean_org = _org(str(org))
            company_context = _company_context(db, clean_org)
            if company_context:
                raw_answer = _grounded_answer(payload.message, company_context)
                answer = raw_answer
                if _openai_available():
                    try:
                        ctx_str = json.dumps(company_context, ensure_ascii=False, default=str)
                        enhanced = _call_openai(_build_system_prompt(ctx_str), payload.message)
                        if enhanced and len(enhanced) > 10:
                            answer = enhanced
                    except Exception:
                        answer = raw_answer
                return _make_response(
                    intent="company_information",
                    answer=answer,
                    data={"company_context": company_context},
                    actions=[{"label": "View Company", "type": "company", "org_number": clean_org}],
                    sources=company_context.get("sources", []),
                    session_id=payload.session_id,
                    request_id=request_id,
                )
        except Exception as exc:
            logger.warning("Company context lookup failed: %s", exc)

    # --- General question (with OpenAI or honest fallback) ---
    # intent == "general_question"
    answer = ""
    if _openai_available():
        try:
            # Get top 10 for context
            top_rows = _leaderboard_rows(db, limit=10)
            db_summary = {
                "top_10_by_revenue": [
                    {"name": r["name"], "org_number": r["org_number"],
                     "revenue": _format_amount(r["revenue"], r["currency"]), "year": r["financial_year"]}
                    for r in top_rows
                ],
                "note": "Data sourced from official Brønnøysundregistrene (BRREG) annual accounts."
            }
            system = _build_system_prompt(json.dumps(db_summary, ensure_ascii=False))
            answer = _call_openai(system, payload.message)
        except Exception as exc:
            logger.error("OpenAI general question failed: %s", exc)
            answer = ""

    if not answer:
        top_rows = _leaderboard_rows(db, limit=5)
        if top_rows:
            top_bullets = "\n".join([f"• #{i} {r['name']} — {_format_amount(r['revenue'], r['currency'])} ({r['financial_year']})" for i, r in enumerate(top_rows, 1)])
            answer = (
                f"Here is the latest corporate intelligence from official Brønnøysundregistrene records:\n\n"
                f"🏆 Top 5 Companies by Operating Revenue:\n{top_bullets}\n\n"
                f"You can ask me to find any company, compare two organisation numbers, view biggest movers, or explore sector rankings."
            )
        else:
            answer = ("I can help you search Norwegian companies, understand revenue and financial performance, "
                      "compare companies, analyze uploaded data, and explain leaderboard rankings. "
                      "Try asking: 'Who is #1 by revenue?', 'Find Equinor', or 'Compare 923609016 and 984661185'.")

    return _make_response(
        intent="general_question",
        answer=answer,
        actions=[
            {"label": "View Leaderboard", "type": "navigation", "route": "/leaderboard"},
        ],
        session_id=payload.session_id,
        request_id=request_id,
    )
