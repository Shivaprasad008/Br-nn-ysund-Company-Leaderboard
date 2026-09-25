"""Analytics and AI domain router aggregator.

Assembles AI chat, company analysis, dataset comparisons, and health checks.
Each underlying sub-router has a single clear responsibility.
"""
from __future__ import annotations

from fastapi import APIRouter
from backend.domains.analytics.chat_router import router as chat_router

router = APIRouter()
router.include_router(chat_router)

__all__ = ["router"]
