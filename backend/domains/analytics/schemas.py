"""Pydantic schemas for AI queries and dataset comparison."""
from __future__ import annotations

from typing import Any, Optional
from pydantic import BaseModel, Field


class AIChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=1000)
    context: Optional[dict[str, Any]] = None
    session_id: Optional[str] = None


class CompanyAIRequest(BaseModel):
    org_number: str
    question: str
    compare_org_number: Optional[str] = None


class DatasetCompareRequest(BaseModel):
    left_import_id: int
    right_import_id: int
