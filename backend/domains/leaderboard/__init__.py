"""Leaderboard, rankings, categories, and platform stats domain."""
from backend.domains.leaderboard.router import router as leaderboard_router
from backend.domains.leaderboard.categories_router import router as categories_router
from backend.domains.leaderboard.stats_router import router as stats_router

__all__ = [
    "leaderboard_router",
    "categories_router",
    "stats_router"
]
