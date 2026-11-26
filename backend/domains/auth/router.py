"""User Authentication and Profile Management API Router — with Email OTP Verification."""
from __future__ import annotations

import logging
import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status

from backend.core.database import get_db
from backend.domains.auth.schemas import (
    RegisterRequest, LoginRequest, ForgotPasswordRequest,
    VerifyEmailRequest, ResendOTPRequest,
    UserProfileResponse, AuthSuccessResponse,
    RegisterPendingResponse, VerifyEmailSuccessResponse
)
from backend.domains.auth.security import (
    hash_password, verify_password, generate_session_token
)
from backend.domains.auth.repository import (
    init_auth_tables, get_user_by_email, get_user_by_id,
    create_user, create_session, get_user_from_token, delete_session,
    create_email_verification, verify_email_otp, can_resend_otp, record_resend
)
from backend.domains.auth.email_service import send_otp_email

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])


def get_current_user(
    authorization: Optional[str] = Header(None),
    db: sqlite3.Connection = Depends(get_db)
) -> sqlite3.Row:
    """Dependency that extracts Bearer token and returns authenticated user."""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing or malformed Authorization header. Expected 'Bearer <token>'."
        )
    token = authorization[len("Bearer "):].strip()
    user = get_user_from_token(db, token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or token is invalid. Please log in again."
        )
    return user


def _mask_email(email: str) -> str:
    """Returns a partially masked email: u***@example.com"""
    parts = email.split("@")
    if len(parts) != 2:
        return email
    local, domain = parts
    masked_local = local[0] + "***" if len(local) > 1 else "***"
    return f"{masked_local}@{domain}"


# ---------------------------------------------------------------------------
# Registration — now two-step: register → verify email
# ---------------------------------------------------------------------------

@router.post("/register", response_model=RegisterPendingResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Step 1 of 2: Creates a new unverified user account and sends an OTP to their email.
    The account is NOT yet activated. Call /verify-email to complete registration.
    """
    existing = get_user_by_email(db, payload.email)
    if existing:
        # If already verified, reject; if pending, allow re-verification
        if existing["email_verified"]:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists."
            )
        # Unverified account exists: resend OTP
        user_id = existing["id"]
        allowed, reason = can_resend_otp(db, user_id)
        if not allowed:
            raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=reason)
        otp = create_email_verification(db, user_id, payload.email)
        record_resend(db, user_id)
        send_otp_email(payload.email, otp, existing["full_name"])
        return RegisterPendingResponse(
            user_id=user_id,
            email=payload.email,
            email_masked=_mask_email(payload.email),
            message="A verification code has been sent to your email address."
        )

    pw_hash = hash_password(payload.password)
    user_id = create_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password_hash=pw_hash,
        company=payload.company,
        role=payload.role,
        email_verified=False  # Not verified until OTP confirmed
    )

    # Generate and send OTP
    otp = create_email_verification(db, user_id, payload.email)
    email_sent = send_otp_email(payload.email, otp, payload.full_name)

    if not email_sent:
        logger.warning("OTP email delivery failed for user %s", user_id)

    return RegisterPendingResponse(
        user_id=user_id,
        email=payload.email,
        email_masked=_mask_email(payload.email),
        message="Account created. Please check your email for a verification code."
    )


@router.post("/verify-email", response_model=VerifyEmailSuccessResponse)
def verify_email(payload: VerifyEmailRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Step 2 of 2: Verifies the OTP sent during registration.
    On success, activates the account and returns confirmation.
    """
    user = get_user_by_id(db, payload.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user["email_verified"]:
        return VerifyEmailSuccessResponse(
            user_id=user["id"],
            email=user["email"],
            full_name=user["full_name"],
            message="Email is already verified. You can log in."
        )

    success, message = verify_email_otp(db, payload.user_id, payload.otp)
    if not success:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=message)

    # Re-fetch to confirm update
    user = get_user_by_id(db, payload.user_id)
    return VerifyEmailSuccessResponse(
        user_id=user["id"],
        email=user["email"],
        full_name=user["full_name"],
        message="Email verified successfully. Your account is now active."
    )


@router.post("/resend-otp")
def resend_otp(payload: ResendOTPRequest, db: sqlite3.Connection = Depends(get_db)):
    """Resends an OTP to the registered email. Rate-limited and cooldown-enforced."""
    user = get_user_by_id(db, payload.user_id)
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found.")

    if user["email_verified"]:
        return {"message": "Email is already verified. No OTP needed."}

    allowed, reason = can_resend_otp(db, payload.user_id)
    if not allowed:
        raise HTTPException(status_code=status.HTTP_429_TOO_MANY_REQUESTS, detail=reason)

    otp = create_email_verification(db, payload.user_id, user["email"])
    record_resend(db, payload.user_id)
    send_otp_email(user["email"], otp, user["full_name"])
    return {"message": "A new verification code has been sent to your email.", "email_masked": _mask_email(user["email"])}


# ---------------------------------------------------------------------------
# Login — enforces email verification
# ---------------------------------------------------------------------------

@router.post("/login", response_model=AuthSuccessResponse)
def login(payload: LoginRequest, db: sqlite3.Connection = Depends(get_db)):
    """Authenticates credentials. Enforces email verification before granting access."""
    user = get_user_by_email(db, payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please verify your credentials."
        )

    if not user["email_verified"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"EMAIL_NOT_VERIFIED:{user['id']}",
        )

    token = generate_session_token()
    expires_at = create_session(db, user["id"], token)

    return AuthSuccessResponse(
        token=token,
        expires_at=expires_at,
        user=UserProfileResponse(
            id=user["id"],
            full_name=user["full_name"],
            email=user["email"],
            company=user["company"],
            role=user["role"],
            email_verified=bool(user["email_verified"]),
            created_at=user["created_at"]
        )
    )


@router.get("/me", response_model=UserProfileResponse)
def get_profile(current_user: sqlite3.Row = Depends(get_current_user)):
    """Returns profile information for the actively authenticated session."""
    return UserProfileResponse(
        id=current_user["id"],
        full_name=current_user["full_name"],
        email=current_user["email"],
        company=current_user["company"],
        role=current_user["role"],
        email_verified=bool(current_user["email_verified"]),
        created_at=current_user["created_at"]
    )


@router.post("/logout")
def logout(
    authorization: Optional[str] = Header(None),
    db: sqlite3.Connection = Depends(get_db)
):
    """Terminates session by invalidating token in database."""
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):].strip()
        delete_session(db, token)
    return {"message": "Successfully logged out."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: sqlite3.Connection = Depends(get_db)):
    """Password reset initiation endpoint. Always returns neutral response to prevent email enumeration."""
    user = get_user_by_email(db, payload.email)
    if user:
        logger.info("Password reset requested for registered account: %s", payload.email)
        # In production: generate secure reset token and email a reset link (not a password)
    return {
        "message": f"If an account exists for {payload.email}, password reset instructions have been dispatched."
    }
