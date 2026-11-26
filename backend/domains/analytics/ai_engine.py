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
    "top company", "top companies", "top 5", "top 10", "top 3", "top 20",
    "most revenue", "who ranks first", "who is first", "who is #1",
    "best company", "biggest company", "largest company", "who leads",
    "revenue leader", "revenue champion", "leaderboard", "rankings", "ranking",
]

NAVIGATION_TERMS = [
    "open the leaderboard", "take me to the leaderboard",
    "show me the leaderboard page", "go to leaderboard",
    "navigate to leaderboard",
]

BIGGEST_MOVERS_TERMS = [
    "biggest mover", "biggest change", "most growth", "fastest growing",
    "top growth", "biggest decline", "biggest drop", "biggest increase",
    "who grew", "who declined", "revenue change", "movers", "biggest movers",
]

COMPANY_SEARCH_TERMS = [
    "find ", "search ", "look up ", "tell me about ", "show me ",
    "what is ", "who is ", "info on ", "information on ", "details on ",
    "about company", "show company", "financials for", "profile of",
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
    if any(term in q for term in LEADERBOARD_QUERY_TERMS) or bool(re.search(r"\btop\s*\d+\b", q)):
        return "leaderboard_query"
    if any(term in q for term in BIGGEST_MOVERS_TERMS):
        return "biggest_movers"
    if any(term in q for term in COMPANY_COMPARISON_TERMS):
        return "company_comparison"
    if any(term in q for term in COMPANY_SEARCH_TERMS) or bool(re.search(r"\b\d{9}\b", q)):
        return "company_search"
    if any(term in q for term in ["methodology", "gaap", "accounting", "how is", "audit", "sources", "verified"]):
        return "methodology_query"

    return "general_query"


def openai_available() -> bool:
    """Check if OpenAI API key is configured and library is importable."""
    if not os.getenv("OPENAI_API_KEY"):
        return False
    try:
        import openai  # type: ignore # noqa: F401
        return True
    except ImportError:
        return False


def call_openai(system_prompt: str, user_message: str, model: str | None = None) -> str:
    """Call OpenAI API. Returns answer string or raises on failure."""
    try:
        from openai import OpenAI  # type: ignore
    except ImportError as exc:
        raise RuntimeError(
            "The 'openai' package is required for OpenAI API synthesis. "
            "Please install it or use grounded database fallback."
        ) from exc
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

    curr = f.get("currency") or "NOK"
    rev_str = format_amount(f.get("revenue"), curr) if f.get("revenue") is not None else "Not Available"
    profit_str = format_amount(f.get("operating_profit"), curr) if f.get("operating_profit") is not None else "Not Available"
    year_str = str(f.get("year") or f.get("financial_year") or "Latest Reported")

    if comparison and (("compar" in q) or ("versus" in q) or (" vs " in q)):
        other = comparison.get("company", {})
        other_fin = comparison.get("financials", {})
        other_curr = other_fin.get("currency") or "NOK"
        other_rev = format_amount(other_fin.get("revenue"), other_curr) if other_fin.get("revenue") is not None else "Not Available"
        return (
            f"Comparison between {c.get('name')} ({c.get('org_number')}) and {other.get('name')} ({other.get('org_number')}):\n"
            f"• Verified Revenue: {rev_str} ({year_str}) vs {other_rev} ({other_fin.get('year') or 'Latest'})\n"
            f"• Operating Profit: {profit_str} vs {format_amount(other_fin.get('operating_profit'), other_curr)}\n"
            f"• Registered Staff: {display_field(c.get('employees'))} vs {display_field(other.get('employees'))}\n"
            f"• National Ranking: #{r.get('national_rank') or 'N/A'} vs #{comparison.get('ranking', {}).get('national_rank') or 'N/A'}."
        )

    if "employee" in q or "personnel" in q or "staff" in q or "worker" in q:
        return f"{c.get('name')} has {display_field(c.get('employees'))} registered employees on file with Brønnøysundregistrene."
    if "legal form" in q or "organization form" in q or "org form" in q:
        return f"{c.get('name')} is registered as {display_field(c.get('organization_form'))} (AS / Aksjeselskap)."
    if "status" in q or "active" in q or "bankrupt" in q or "liquidation" in q:
        return f"The current official registration status for {c.get('name')} is {display_field(c.get('status'))}."
    if "registered" in q or "registration" in q:
        return f"{c.get('name')} was officially registered on {display_field(c.get('registration_date'))}."
    if "location" in q or "address" in q or "where" in q or "municipality" in q or "city" in q:
        return f"{c.get('name')} is headquartered at {display_field(c.get('address'))}, {display_field(c.get('postal_code'))} {display_field(c.get('city') or c.get('municipality'))}, Norway."
    if "nace" in q or "industry" in q or "sector" in q or "what does" in q or "business" in q:
        return f"{c.get('name')} operates in the {display_field(c.get('industry'))} sector (NACE {display_field(c.get('nace_code'))})."
    if "rank" in q or "standing" in q or "position" in q:
        national = f"#{r.get('national_rank')}" if r.get("national_rank") is not None else "Unranked"
        sector = f"#{r.get('sector_rank')}" if r.get("sector_rank") is not None else "Unranked"
        return f"{c.get('name')} ranks {national} in Norway overall by revenue, and {sector} within the {c.get('industry', 'industry')} sector."
    if "grow" in q or "change" in q or "increased" in q or "decreased" in q or "trajectory" in q:
        rev_g = f"{g.get('revenue'):+.1f}%" if g.get("revenue") is not None else "Not Available"
        prof_g = f"{g.get('profit'):+.1f}%" if g.get("profit") is not None else "Not Available"
        return f"YoY Growth for {c.get('name')}: Revenue change is {rev_g}; operating profit change is {prof_g}."
    if "profit" in q or "operating result" in q or "margin" in q:
        margin_note = f" with {f.get('operating_margin_pct')}% margin" if f.get("operating_margin_pct") is not None else ""
        return f"{c.get('name')} reported an operating profit of {profit_str}{margin_note} for fiscal year {year_str}."
    if "revenue" in q or "sales" in q or "turnover" in q or "how much" in q or "driftsinntekter" in q:
        return f"{c.get('name')} reported verified statutory operating revenue of {rev_str} in fiscal year {year_str}."
    if "history" in q or "filing" in q or "accounts" in q:
        return f"{c.get('name')} ({c.get('org_number')}) has latest filed statutory revenue of {rev_str} and operating profit of {profit_str} for FY {year_str}."

    return (
        f"Verified Brønnøysund intelligence for {c.get('name')} (Org. {c.get('org_number')}):\n"
        f"• Revenue: {rev_str} ({year_str})\n"
        f"• Operating Profit: {profit_str}\n"
        f"• National Rank: #{r.get('national_rank') or 'N/A'}\n"
        f"• Sector: {c.get('industry', 'Commercial Enterprise')}\n"
        f"• Location: {c.get('city') or c.get('municipality') or 'Norway'}\n"
        f"• Staff: {display_field(c.get('employees'))} employees"
    )
