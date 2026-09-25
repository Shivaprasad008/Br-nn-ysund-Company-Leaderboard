"""Backwards-compatible facade for companies router.
Delegates to backend.domains.companies.
"""
from backend.domains.companies import companies_router as router

__all__ = ["router"]
