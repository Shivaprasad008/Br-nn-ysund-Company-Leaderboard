"""Advisory AI Assistant intelligence engine.

Handles deterministic intent routing, grounded prompt construction, OpenAI API
calls with graceful error handling, and structured database fallbacks.
AI is strictly advisory: no ranking, persistence, or company data is ever derived from AI output.
"""
from __future__ import annotations

import json
import logging
import os
import re
import sqlite3
from typing import Any, Optional

from backend.domains.analytics.ai_tools import (
    format_amount, display_field, query_leaderboard_rows,
    search_companies_db, get_biggest_movers, get_company_context
)

logger = logging.getLogger("analytics.ai_engine")

# ---------------------------------------------------------------------------
# Intent Patterns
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


def classify_intent(message: str) -> str:
    """Deterministic intent classifier based on query structure."""
    q = message.lower().strip()

    if any(term in q for term in NAVIGATION_TERMS):
        return "open_leaderboard"
    if any(term in q for term in UPLOAD_TERMS):
        return "upload_data"
    if any(term in q for term in LEADERBOARD_QUERY_TERMS):
        return "leaderboard_query"
    if any(term in q for term in BIGGEST_MOVERS_TERMS):
        return "biggest_movers"
    if any(term in q for term in COMPANY_COMPARISON_TERMS):
        return "company_comparison"
    if any(term in q for term in COMPANY_SEARCH_TERMS) or re.search(r"\b\d{9}\b", q):
        return "company_search"
    if any(term in q for term in ["methodology", "GAAP", "accounting", "how is", "audit", "sources"]):
        return "methodology_query"

    return "general_query"


def openai_available() -> bool:
    """Check if OpenAI API key is configured."""
    return bool(os.getenv("OPENAI_API_KEY"))


def call_openai(system_prompt: str, user_message: str, model: str | None = None) -> str:
    """Call OpenAI API. Returns answer string or raises on failure."""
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


def build_system_prompt(db_context: str) -> str:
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


def build_grounded_answer(question: str, context: dict[str, Any], comparison: dict[str, Any] | None = None) -> str:
    """Produce deterministic factual answer grounded strictly in verified DB context."""
    q = question.lower()
    c = context.get("company", {})
    f = context.get("financials", {})
    r = context.get("ranking", {})
    g = context.get("growth", {})

    if not c:
        return "Company information is not available for this query."

    if comparison and (("compar" in q) or ("versus" in q) or (" vs " in q)):
        other = comparison.get("company", {})
        other_fin = comparison.get("financials", {})
        return (
            f"{c.get('name')} ({c.get('org_number')}) vs {other.get('name')} ({other.get('org_number')}): "
            f"revenue {display_field(f.get('revenue'))} {f.get('currency') or ''} vs {display_field(other_fin.get('revenue'))} {other_fin.get('currency') or ''}; "
            f"employees {display_field(c.get('employees'))} vs {display_field(other.get('employees'))}; "
            f"national rank #{r.get('national_rank') or 'N/A'} vs #{comparison.get('ranking', {}).get('national_rank') or 'N/A'}."
        )

    if "employee" in q or "personnel" in q:
        return f"{c.get('name')} has {display_field(c.get('employees'))} employees."
    if "legal form" in q or "organization form" in q:
        return f"{c.get('name')} is registered as {display_field(c.get('organization_form'))}."
    if "status" in q or "active" in q or "bankrupt" in q:
        return f"The current registered status for {c.get('name')} is {display_field(c.get('status'))}."
    if "registered" in q or "registration" in q:
        return f"{c.get('name')} was registered on {display_field(c.get('registration_date'))}."
    if "location" in q or "address" in q or "where" in q:
        return f"{c.get('name')} is located at {display_field(c.get('address'))}, {display_field(c.get('postal_code'))} {display_field(c.get('city') or c.get('municipality'))}, Norway."
    if "nace" in q or "industry" in q or "sector" in q or "what does" in q:
        return f"{c.get('name')} operates in {display_field(c.get('industry'))} (NACE {display_field(c.get('nace_code'))})."
    if "rank" in q:
        national = f"#{r.get('national_rank')}" if r.get("national_rank") is not None else "Not Available"
        sector = f"#{r.get('sector_rank')}" if r.get("sector_rank") is not None else "Not Available"
        return f"{c.get('name')} is ranked {national} nationally and {sector} in its sector."
    if "grow" in q or "change" in q or "increased" in q or "decreased" in q:
        return f"Revenue growth versus previous year is {display_field(g.get('revenue'), '%')}; operating-profit growth is {display_field(g.get('profit'), '%')}."
    if "profit" in q:
        return f"Operating profit was {display_field(f.get('operating_profit'))} {f.get('currency') or ''} in {display_field(f.get('year'))}."
    if "revenue" in q or "sales" in q:
        return f"Operating revenue was {display_field(f.get('revenue'))} {f.get('currency') or ''} in {display_field(f.get('year'))}."

    return (
        f"Here is verified Brønnøysund data for {c.get('name')} ({c.get('org_number')}): "
        f"Industry: {display_field(c.get('industry'))}, Location: {display_field(c.get('city') or c.get('municipality'))}, "
        f"Revenue: {display_field(f.get('revenue'))} {f.get('currency') or ''}, Employees: {display_field(c.get('employees'))}, "
        f"National Rank: {display_field(r.get('national_rank'), prefix='#')}."
    )
