"""Company profiles, historical annual reports, transparency audit trail, and growth endpoints."""
from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional, List, Dict, Any
import sqlite3

from backend.core.database import get_db
from backend.schemas import CompanyDetailResponse
from backend.domains.companies.service import fetch_company_profile
from backend.domains.imports.service import growth
from data_pipeline.normalize import normalize_org_number

router = APIRouter(prefix="/api/companies", tags=["Companies"])


@router.get("/{org_number}", response_model=CompanyDetailResponse)
def get_company_route(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns full profile of a company including all submitted annual financial reports."""
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid 9-digit Norwegian organization number")

    profile = fetch_company_profile(conn=db, org_number=clean_org)
    if not profile:
        raise HTTPException(status_code=404, detail=f"Company with org number {clean_org} not found")

    return profile


@router.get("/{org_number}/audit")
def get_company_audit_trail(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Returns complete audit trail and traceability information for an organization."""
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid organization number")

    profile = fetch_company_profile(conn=db, org_number=clean_org)
    if not profile:
        raise HTTPException(status_code=404, detail="Company not found")

    return {
        "org_number": clean_org,
        "company_name": profile["company"]["name"],
        "enhetsregisteret_source": f"https://data.brreg.no/enhetsregisteret/api/enheter/{clean_org}",
        "regnskapsregisteret_source": f"https://data.brreg.no/regnskapsregisteret/regnskap/{clean_org}",
        "metadata_last_updated": profile["company"]["updated_at"],
        "historical_records_count": len(profile["historical_financials"]),
        "records_audit": profile["historical_financials"]
    }


@router.get("/{org_number}/growth")
def get_company_growth(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """Calculate revenue growth trajectory for a company across its reporting periods."""
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid organization number")

    profile = fetch_company_profile(conn=db, org_number=clean_org)
    if not profile:
        raise HTTPException(status_code=404, detail="Company not found")

    history = [
        (record["financial_year"], record["revenue"])
        for record in profile["historical_financials"]
        if record.get("revenue") is not None
    ]
    growth_data = growth(history)
    return {
        "org_number": clean_org,
        "company_name": profile["company"]["name"],
        "growth": growth_data,
        "history": [
            {"year": y, "revenue": rev}
            for y, rev in sorted(history, key=lambda x: x[0], reverse=True)
        ]
    }
