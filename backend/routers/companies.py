"""
Company profiles, historical annual reports, and transparency endpoints.
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from typing import Optional, List, Dict, Any
import sqlite3

from backend.database import get_db
from backend.schemas import CompanyDetailResponse
from data_pipeline.rank import get_company_profile
from data_pipeline.normalize import normalize_org_number

router = APIRouter(prefix="/api/companies", tags=["Companies"])


@router.get("/{org_number}", response_model=CompanyDetailResponse)
def get_company_route(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """
    Returns full profile of a company including all submitted annual financial reports,
    extraction statuses, source IDs, and national/category ranking.
    """
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid 9-digit Norwegian organization number")

    profile = get_company_profile(conn=db, org_number=clean_org)
    if not profile:
        raise HTTPException(status_code=404, detail=f"Company with org number {clean_org} not found")

    return profile


@router.get("/{org_number}/audit")
def get_company_audit_trail(org_number: str, db: sqlite3.Connection = Depends(get_db)):
    """
    Returns complete audit trail and traceability information for an organization:
    sources, API endpoints, raw fields extracted, and quality validation.
    """
    clean_org = normalize_org_number(org_number)
    if not clean_org:
        raise HTTPException(status_code=400, detail="Invalid organization number")

    profile = get_company_profile(conn=db, org_number=clean_org)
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
