"""Payments domain API endpoints."""
from __future__ import annotations
import sqlite3
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException

from backend.core.database import get_db
from .schemas import (
    PaymentIntentRequest, PaymentIntentResponse,
    PaymentVerificationRequest, PaymentVerificationResponse
)
from .service import create_payment_intent, verify_payment, get_payment_status

router = APIRouter(prefix="/api/payments", tags=["payments"])

@router.post("/intent", response_model=PaymentIntentResponse)
def create_intent_endpoint(
    req: PaymentIntentRequest,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Generates a secure server-side payment intent for an advertisement."""
    return create_payment_intent(
        conn=conn,
        ad_id=req.advertisement_id,
        package_id=req.package_id,
        duration_days=req.duration_days
    )

@router.post("/verify", response_model=PaymentVerificationResponse)
def verify_payment_endpoint(
    req: PaymentVerificationRequest,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Verifies transaction reference with provider and updates ad to pending_review."""
    return verify_payment(
        conn=conn,
        payment_id=req.payment_id,
        transaction_reference=req.transaction_reference,
        simulate_failure=req.simulate_failure
    )

@router.get("/{payment_id}")
def get_payment_endpoint(
    payment_id: str,
    conn: sqlite3.Connection = Depends(get_db)
):
    """Retrieve payment status."""
    return get_payment_status(conn, payment_id)
