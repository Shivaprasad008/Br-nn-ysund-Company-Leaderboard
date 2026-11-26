"""Payments service layer."""
from __future__ import annotations
import uuid
import json
import sqlite3
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from fastapi import HTTPException

from .schemas import (
    PaymentIntentResponse, PaymentVerificationResponse
)
from .providers.stripe_provider import StripeProvider
from backend.domains.advertisements.service import get_package_price

provider = StripeProvider()

def create_payment_intent(
    conn: sqlite3.Connection,
    ad_id: str,
    package_id: str,
    duration_days: int,
    user_id: Optional[str] = None
) -> PaymentIntentResponse:
    """Create a verified payment intent tied to an advertisement."""
    cur = conn.cursor()
    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    ad = cur.fetchone()
    if not ad:
        raise HTTPException(status_code=404, detail="Advertisement not found.")

    price = get_package_price(package_id, duration_days)
    if price is None:
        raise HTTPException(
            status_code=400,
            detail="Pricing is not configured for this advertising package/duration. Please contact sales."
        )

    # Call provider to create intent
    intent_data = provider.create_intent(
        amount=price,
        currency="NOK",
        metadata={"ad_id": ad_id, "package": package_id, "duration": duration_days}
    )

    payment_id = str(uuid.uuid4())
    now_str = datetime.now(timezone.utc).isoformat()

    cur.execute("""
    INSERT INTO payments (
        id, advertisement_id, user_id, provider, transaction_reference,
        amount, currency, status, provider_response, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'NOK', 'payment_required', ?, ?, ?)
    """, (
        payment_id, ad_id, user_id, provider.provider_name,
        intent_data["transaction_reference"], price,
        json.dumps(intent_data), now_str, now_str
    ))

    cur.execute("""
    UPDATE advertisements 
    SET payment_id = ?, payment_status = 'payment_required', updated_at = ?
    WHERE id = ?
    """, (payment_id, now_str, ad_id))

    conn.commit()

    return PaymentIntentResponse(
        payment_id=payment_id,
        advertisement_id=ad_id,
        client_secret=intent_data["client_secret"],
        transaction_reference=intent_data["transaction_reference"],
        amount=price,
        currency="NOK",
        status="payment_required",
        provider=provider.provider_name
    )

def verify_payment(
    conn: sqlite3.Connection,
    payment_id: str,
    transaction_reference: str,
    simulate_failure: bool = False
) -> PaymentVerificationResponse:
    """Verify transaction with provider and update payment and advertisement records.
    Payment is NEVER marked as paid without confirmed provider verification.
    """
    cur = conn.cursor()
    cur.execute("SELECT * FROM payments WHERE id = ?", (payment_id,))
    payment = cur.fetchone()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found.")

    now_str = datetime.now(timezone.utc).isoformat()
    ad_id = payment["advertisement_id"]

    if simulate_failure:
        cur.execute("""
        UPDATE payments SET status = 'failed', updated_at = ? WHERE id = ?
        """, (now_str, payment_id))
        cur.execute("""
        UPDATE advertisements SET payment_status = 'failed', updated_at = ? WHERE id = ?
        """, (now_str, ad_id))
        conn.commit()

        return PaymentVerificationResponse(
            payment_id=payment_id,
            advertisement_id=ad_id,
            status="failed",
            is_verified=False,
            amount=payment["amount"],
            currency=payment["currency"],
            message="Payment verification rejected by bank/provider.",
            ad_status="pending_payment"
        )

    # Provider verification call
    verification = provider.verify_payment(
        transaction_reference=transaction_reference,
        expected_amount=payment["amount"],
        currency=payment["currency"]
    )

    if not verification.get("is_verified", False):
        cur.execute("""
        UPDATE payments SET status = 'failed', provider_response = ?, updated_at = ? WHERE id = ?
        """, (json.dumps(verification), now_str, payment_id))
        cur.execute("""
        UPDATE advertisements SET payment_status = 'failed', updated_at = ? WHERE id = ?
        """, (now_str, ad_id))
        conn.commit()

        return PaymentVerificationResponse(
            payment_id=payment_id,
            advertisement_id=ad_id,
            status="failed",
            is_verified=False,
            amount=payment["amount"],
            currency=payment["currency"],
            message="Payment could not be verified by provider.",
            ad_status="pending_payment"
        )

    # Verified successfully
    cur.execute("""
    UPDATE payments 
    SET status = 'paid', provider_response = ?, updated_at = ?
    WHERE id = ?
    """, (json.dumps(verification), now_str, payment_id))

    # Advertisement transitions to status='pending_review', payment_status='paid'
    cur.execute("""
    UPDATE advertisements 
    SET payment_status = 'paid', status = 'pending_review', updated_at = ?
    WHERE id = ?
    """, (now_str, ad_id))

    conn.commit()

    return PaymentVerificationResponse(
        payment_id=payment_id,
        advertisement_id=ad_id,
        status="paid",
        is_verified=True,
        amount=payment["amount"],
        currency=payment["currency"],
        message="Payment verified successfully. Advertisement submitted for admin review.",
        ad_status="pending_review"
    )

def get_payment_status(conn: sqlite3.Connection, payment_id: str) -> Dict[str, Any]:
    cur = conn.cursor()
    cur.execute("SELECT * FROM payments WHERE id = ?", (payment_id,))
    payment = cur.fetchone()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment record not found.")
    return dict(payment)
