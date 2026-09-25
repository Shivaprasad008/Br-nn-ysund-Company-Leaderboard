"""Backwards-compatible facade for categories router.
Delegates to backend.domains.leaderboard.
"""
from backend.domains.leaderboard.categories_router import router, classifier

__all__ = ["router", "classifier"]
