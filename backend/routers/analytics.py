"""Backwards-compatible facade for analytics router.
Delegates to backend.domains.analytics.
"""
from backend.domains.analytics import router

__all__ = ["router"]
