"""Analytics and AI intelligence domain."""
from backend.domains.analytics.router import router
from backend.domains.analytics.ai_tools import (
    format_amount, display_field, query_leaderboard_rows,
    search_companies_db, get_biggest_movers, get_company_context
)
from backend.domains.analytics.ai_engine import (
    classify_intent, openai_available, call_openai,
    build_system_prompt, build_grounded_answer
)

__all__ = [
    "router",
    "format_amount",
    "display_field",
    "query_leaderboard_rows",
    "search_companies_db",
    "get_biggest_movers",
    "get_company_context",
    "classify_intent",
    "openai_available",
    "call_openai",
    "build_system_prompt",
    "build_grounded_answer",
]
