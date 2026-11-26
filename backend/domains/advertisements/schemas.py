"""Pydantic schemas for Advertisement domain."""
from __future__ import annotations
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, HttpUrl
from datetime import datetime

class AdPackageInfo(BaseModel):
    id: str
    name: str
    tagline: str
    description: str
    badge: Optional[str] = None
    color: str
    placements: List[str]
    features: List[str]
    # Pricing in NOK; None indicates contact / not configured
    pricing_nok: Dict[int, Optional[float]] = Field(
        default_factory=dict,
        description="Duration days mapped to price in NOK. E.g. {7: 1900, 14: 3400, 30: 5900}"
    )

class AdScreeningRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    category: Optional[str] = Field(None, max_length=80)
    description: str = Field(..., min_length=5, max_length=500)
    cta_text: str = Field(..., min_length=2, max_length=40)
    target_url: str = Field(..., min_length=5, max_length=1000)
    logo_url: Optional[str] = None

class ScreeningCheckResult(BaseModel):
    name: str
    passed: bool
    detail: str

class AdScreeningResponse(BaseModel):
    domain: str = "Advertisement"
    detected: str = "Advertisement Content"
    status: str  # "compatible" | "review_required" | "rejected"
    is_compatible: bool
    score: float
    checks: List[ScreeningCheckResult]
    recommendations: List[str] = Field(default_factory=list)

class AdvertisementCreate(BaseModel):
    title: str = Field(..., min_length=2, max_length=120)
    category: Optional[str] = Field(None, max_length=80)
    description: str = Field(..., min_length=5, max_length=500)
    cta_text: str = Field(..., min_length=2, max_length=40)
    target_url: str = Field(..., min_length=5, max_length=1000)
    logo_url: Optional[str] = None
    creative_url: Optional[str] = None
    placement: str = Field(default="all")  # left, right, featured, all
    package: str = Field(default="live_sponsored")
    duration_days: int = Field(default=30)
    color_key: Optional[str] = "blue"

class AdvertisementUpdateStatus(BaseModel):
    status: str  # pending_review, approved, scheduled, live, paused, expired, rejected
    priority: Optional[int] = None
    start_at: Optional[str] = None
    end_at: Optional[str] = None
    admin_notes: Optional[str] = None

class AdvertisementResponse(BaseModel):
    id: str
    advertiser_id: Optional[str] = None
    title: str
    category: Optional[str] = None
    description: str
    logo_url: Optional[str] = None
    creative_url: Optional[str] = None
    cta_text: str
    target_url: str
    placement: str
    package: str
    duration_days: int
    status: str
    start_at: Optional[str] = None
    end_at: Optional[str] = None
    priority: int
    payment_status: str
    payment_id: Optional[str] = None
    screening_status: str
    screening_notes: Optional[str] = None
    color_key: str
    created_at: str
    updated_at: str

class AdvertisementAnalytics(BaseModel):
    advertisement_id: str
    impressions: int
    clicks: int
    ctr_percent: Optional[float] = None
    spend_nok: Optional[float] = None
    payment_status: str
    status: str
    start_at: Optional[str] = None
    end_at: Optional[str] = None
    has_analytics: bool = True
