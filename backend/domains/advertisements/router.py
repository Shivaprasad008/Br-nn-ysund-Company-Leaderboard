"""Advertisements domain API routes."""
from __future__ import annotations
import sqlite3
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, Request

from backend.core.database import get_db
from .schemas import (
    AdPackageInfo, AdScreeningRequest, AdScreeningResponse,
    AdvertisementCreate, AdvertisementUpdateStatus, AdvertisementResponse,
    AdvertisementAnalytics
)
from .screening import screen_advertisement
from .service import (
    get_packages, create_ad, get_active_ads, get_all_ads_admin,
    get_ad_by_id, update_ad_status, record_ad_event, get_ad_analytics
)

router = APIRouter(prefix="/api/advertisements", tags=["advertisements"])

@router.get("/packages", response_model=List[AdPackageInfo])
def get_packages_endpoint():
    """Retrieve all backend-configured advertising packages and pricing."""
    return get_packages()

@router.get("/active", response_model=List[AdvertisementResponse])
def get_active_ads_endpoint(
    placement: Optional[str] = Query(None, description="left | right | featured | all"),
    conn: sqlite3.Connection = Depends(get_db)
):
    """Retrieve actively rotating, approved, and currently scheduled sponsored ads.
    Does not display expired or unapproved advertisements.
    """
    return get_active_ads(conn, placement)

@router.post("/screen", response_model=AdScreeningResponse)
def screen_ad_endpoint(req: AdScreeningRequest):
    """AI screening endpoint to validate ad copy, URL, category, and creative formatting."""
    return screen_advertisement(req)

@router.post("", response_model=AdvertisementResponse)
def create_ad_endpoint(
    data: AdvertisementCreate,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Submits a new advertisement. Runs automated AI screening and marks for review."""
    return create_ad(conn, data)

@router.get("/admin/all", response_model=List[AdvertisementResponse])
def get_all_ads_endpoint(
    conn: sqlite3.Connection = Depends(get_db)
):
    """Admin moderation queue — returns all submitted advertisements."""
    return get_all_ads_admin(conn)

@router.get("/{ad_id}", response_model=AdvertisementResponse)
def get_ad_endpoint(
    ad_id: str,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Retrieve details for a specific advertisement."""
    ad = get_ad_by_id(conn, ad_id)
    if not ad:
        raise HTTPException(status_code=404, detail="Advertisement not found.")
    return ad

@router.patch("/{ad_id}/status", response_model=AdvertisementResponse)
def update_ad_status_endpoint(
    ad_id: str,
    update: AdvertisementUpdateStatus,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Admin action: Approve, Reject, Pause, Schedule, Extend, or Stop an advertisement."""
    valid_statuses = {"pending_review", "approved", "scheduled", "live", "paused", "expired", "rejected"}
    if update.status not in valid_statuses:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid status '{update.status}'. Allowed: {', '.join(valid_statuses)}"
        )

    updated = update_ad_status(conn, ad_id, update)
    if not updated:
        raise HTTPException(status_code=404, detail="Advertisement not found.")
    return updated

@router.post("/{ad_id}/impression")
def record_impression_endpoint(
    ad_id: str,
    request: Request,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Tracks a genuine advertisement impression event."""
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    recorded = record_ad_event(conn, ad_id, "impression", ip_hash=client_ip, user_agent=user_agent)
    if not recorded:
        return {"status": "ignored", "event": "impression", "reason": "ad_not_found"}
    return {"status": "recorded", "event": "impression"}

@router.post("/{ad_id}/click")
def record_click_endpoint(
    ad_id: str,
    request: Request,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Tracks a genuine advertisement click-through event."""
    client_ip = request.client.host if request.client else None
    user_agent = request.headers.get("user-agent")
    recorded = record_ad_event(conn, ad_id, "click", ip_hash=client_ip, user_agent=user_agent)
    if not recorded:
        return {"status": "ignored", "event": "click", "reason": "ad_not_found"}
    return {"status": "recorded", "event": "click"}

@router.get("/{ad_id}/analytics", response_model=AdvertisementAnalytics)
def get_analytics_endpoint(
    ad_id: str,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Returns actual recorded impressions, clicks, CTR, and spend.
    Never fabricates or approximates metrics.
    """
    analytics = get_ad_analytics(conn, ad_id)
    if not analytics:
        raise HTTPException(status_code=404, detail="Advertisement not found.")
    return analytics
