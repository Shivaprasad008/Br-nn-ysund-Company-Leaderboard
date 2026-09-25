"""Backwards-compatible facade for search router.
Delegates to backend.domains.companies.
"""
from backend.domains.companies import search_router as router

__all__ = ["router"]
