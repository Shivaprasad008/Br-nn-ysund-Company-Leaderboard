"""Pydantic schemas for Payments domain."""
from __future__ import annotations
from typing import Optional, Dict, Any
from pydantic import BaseModel, Field

class PaymentIntentRequest(BaseModel):
    advertisement_id: str
    package_id: str
    duration_days: int
    currency: str = "NOK"

class PaymentIntentResponse(BaseModel):
    payment_id: str
    advertisement_id: str
    client_secret: str
    transaction_reference: str
    amount: float
    currency: str
    status: str  # pending, payment_required, processing, paid, failed, cancelled, refunded
    provider: str

class PaymentVerificationRequest(BaseModel):
    payment_id: str
    transaction_reference: str
    payment_method_id: Optional[str] = None
    # For testing or simulation flags (must still pass cryptographic server check)
    simulate_failure: bool = False

class PaymentVerificationResponse(BaseModel):
    payment_id: str
    advertisement_id: str
    status: str  # paid | failed
    is_verified: bool
    amount: float
    currency: str
    message: str
    ad_status: str  # pending_review
