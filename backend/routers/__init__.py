"""Backwards-compatible routers package.
Delegates to domain modules in backend.domains.
"""
from backend.domains.auth import router as auth
from backend.domains.leaderboard import (
    leaderboard_router as leaderboard,
    categories_router as categories,
    stats_router as stats
)
from backend.domains.companies import (
    companies_router as companies,
    search_router as search
)
from backend.domains.imports import router as imports
from backend.domains.analytics import router as analytics

__all__ = [
    "auth",
    "leaderboard",
    "categories",
    "companies",
    "search",
    "stats",
    "imports",
    "analytics"
]
