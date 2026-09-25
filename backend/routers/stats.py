"""Backwards-compatible facade for stats router.
Delegates to backend.domains.leaderboard.
"""
from backend.domains.leaderboard import stats_router as router

__all__ = ["router"]
