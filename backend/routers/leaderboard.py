"""Backwards-compatible facade for leaderboard router.
Delegates to backend.domains.leaderboard.
"""
from backend.domains.leaderboard import leaderboard_router as router

__all__ = ["router"]
