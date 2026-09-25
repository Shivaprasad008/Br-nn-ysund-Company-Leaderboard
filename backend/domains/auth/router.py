"""User Authentication and Profile Management API Router."""
from __future__ import annotations

import logging
import sqlite3
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status

from backend.core.database import get_db
from backend.domains.auth.schemas import (
    RegisterRequest, LoginRequest, ForgotPasswordRequest,
    UserProfileResponse, AuthSuccessResponse
)
from backend.domains.auth.security import (
    hash_password, verify_password, generate_session_token
)
from backend.domains.auth.repository import (
    init_auth_tables, get_user_by_email, get_user_by_id,
    create_user, create_session, get_user_from_token, delete_session
)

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


@router.post("/register", response_model=AuthSuccessResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: sqlite3.Connection = Depends(get_db)):
    """Registers a new user account with unique email enforcement."""
    existing = get_user_by_email(db, payload.email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists."
        )
    pw_hash = hash_password(payload.password)
    user_id = create_user(
        db,
        full_name=payload.full_name,
        email=payload.email,
        password_hash=pw_hash,
        company=payload.company,
        role=payload.role
    )
    user_row = get_user_by_id(db, user_id)
    token = generate_session_token()
    expires_at = create_session(db, user_id, token)

    return AuthSuccessResponse(
        token=token,
        expires_at=expires_at,
        user=UserProfileResponse(
            id=user_row["id"],
            full_name=user_row["full_name"],
            email=user_row["email"],
            company=user_row["company"],
            role=user_row["role"],
            created_at=user_row["created_at"]
        )
    )


@router.post("/login", response_model=AuthSuccessResponse)
def login(payload: LoginRequest, db: sqlite3.Connection = Depends(get_db)):
    """Authenticates credentials and issues a cryptographic session token."""
    user = get_user_by_email(db, payload.email)
    if not user or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please verify your credentials."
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
    """Password reset initiation endpoint."""
    user = get_user_by_email(db, payload.email)
    if user:
        logger.info("Password reset requested for registered account: %s", payload.email)
    return {
        "message": f"If an account exists for {payload.email}, password reset instructions have been dispatched."
    }
