"""Search router: instant full-text search across Norwegian companies, org numbers, and cities."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from typing import List
import sqlite3

from backend.core.database import get_db
from backend.schemas import SearchResultItem
from backend.domains.companies.service import search_companies_service

router = APIRouter(prefix="/api/search", tags=["Search"])


@router.get("", response_model=List[SearchResultItem])
def search_companies(
    q: str = Query(..., min_length=1, description="Search term (company name, 9-digit org number, or municipality)"),
    limit: int = Query(15, ge=1, le=50),
    db: sqlite3.Connection = Depends(get_db)
):
    return search_companies_service(conn=db, query_str=q, limit=limit)
