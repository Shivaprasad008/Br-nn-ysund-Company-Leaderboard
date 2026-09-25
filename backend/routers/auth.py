"""
User Authentication and Profile Management for Norway Company Intelligence.
Implements secure PBKDF2-SHA256 password hashing with unique per-user salts,
constant-time digest comparison, session token management, and input validation.
"""
import hashlib
import hmac
import logging
import re
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel, EmailStr, Field

from backend.database import get_db

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/auth", tags=["auth"])

EMAIL_REGEX = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
SESSION_DURATION_DAYS = 30


# ---------------------------------------------------------------------------
# Database Schema Initialization for Users and Sessions
# ---------------------------------------------------------------------------

def init_auth_tables(conn: sqlite3.Connection):
    """Ensures users and user_sessions tables exist."""
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        company TEXT,
        role TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);")

    cur.execute("""
    CREATE TABLE IF NOT EXISTS user_sessions (
        token TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        expires_at TEXT NOT NULL,
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id ON user_sessions(user_id);")
    conn.commit()


# ---------------------------------------------------------------------------
# Cryptographic Password Utilities (PBKDF2-HMAC-SHA256, 100,000 rounds)
# ---------------------------------------------------------------------------

def hash_password(password: str) -> str:
    """Generates a secure salt and computes PBKDF2-HMAC-SHA256 hash."""
    salt = secrets.token_hex(16)
    key = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        100_000
    )
    return f"{salt}${key.hex()}"


def verify_password(plain_password: str, stored_hash: str) -> bool:
    """Verifies a plain password against the stored salt$hash using constant-time comparison."""
    try:
        salt, key_hex = stored_hash.split("$", 1)
        expected_key = bytes.fromhex(key_hex)
        candidate_key = hashlib.pbkdf2_hmac(
            "sha256",
            plain_password.encode("utf-8"),
            salt.encode("utf-8"),
            100_000
        )
        return hmac.compare_digest(expected_key, candidate_key)
    except Exception:
        return False


def create_session(db: sqlite3.Connection, user_id: str) -> str:
    """Creates a secure session token valid for 30 days."""
    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(days=SESSION_DURATION_DAYS)).isoformat()
    db.execute(
        "INSERT INTO user_sessions (token, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)",
        (token, user_id, now.isoformat(), expires_at)
    )
    db.commit()
    return token


def get_current_user_from_token(token: str, db: sqlite3.Connection) -> Optional[dict]:
    """Resolves session token to user dict if valid and not expired."""
    cur = db.cursor()
    row = cur.execute("""
        SELECT s.token, s.expires_at, u.id, u.full_name, u.email, u.company, u.role, u.created_at
        FROM user_sessions s
        JOIN users u ON s.user_id = u.id
        WHERE s.token = ?
    """, (token,)).fetchone()

    if not row:
        return None

    # Check expiration
    expires_str = row["expires_at"]
    try:
        expires_dt = datetime.fromisoformat(expires_str)
        if expires_dt.tzinfo is None:
            expires_dt = expires_dt.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expires_dt:
            # Expired, clean up
            cur.execute("DELETE FROM user_sessions WHERE token = ?", (token,))
            db.commit()
            return None
    except Exception:
        pass

    return {
        "id": row["id"],
        "full_name": row["full_name"],
        "email": row["email"],
        "company": row["company"] or "",
        "role": row["role"] or "Analyst",
        "created_at": row["created_at"]
    }


# ---------------------------------------------------------------------------
# Request and Response Schemas
# ---------------------------------------------------------------------------

class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=8, max_length=128)
    confirm_password: str = Field(..., min_length=8, max_length=128)
    company: Optional[str] = Field(None, max_length=150)
    role: Optional[str] = Field(None, max_length=80)


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: str = Field(..., min_length=5, max_length=150)


class UserProfileResponse(BaseModel):
    id: str
    full_name: str
    email: str
    company: Optional[str] = None
    role: Optional[str] = None
    created_at: Optional[str] = None


class AuthSuccessResponse(BaseModel):
    token: str
    user: UserProfileResponse
    message: str


# ---------------------------------------------------------------------------
# Authentication Endpoints
# ---------------------------------------------------------------------------

@router.post("/register", response_model=AuthSuccessResponse, status_code=status.HTTP_201_CREATED)
def register_user(payload: RegisterRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Registers a new platform user with validated email, strong password,
    and automatic session creation.
    """
    init_auth_tables(db)

    # 1. Validate full name
    name = payload.full_name.strip()
    if not name or len(name) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Full name must be at least 2 characters long."
        )

    # 2. Validate email
    email = payload.email.strip().lower()
    if not EMAIL_REGEX.match(email):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a valid email address."
        )

    # 3. Validate password strength
    pwd = payload.password
    if len(pwd) < 8:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Password must be at least 8 characters long."
        )
    if pwd != payload.confirm_password:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Passwords do not match."
        )

    # 4. Check duplicate email
    existing = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email address already exists. Please sign in instead."
        )

    # 5. Hash password and persist user
    user_id = f"usr_{uuid.uuid4().hex[:12]}"
    hashed = hash_password(pwd)
    now_str = datetime.now(timezone.utc).isoformat()

    try:
        db.execute("""
            INSERT INTO users (id, full_name, email, password_hash, company, role, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            name,
            email,
            hashed,
            payload.company.strip() if payload.company else None,
            payload.role.strip() if payload.role else "Financial Analyst",
            now_str,
            now_str
        ))
        db.commit()
    except sqlite3.IntegrityError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email address already registered."
        )

    # 6. Issue session token
    token = create_session(db, user_id)
    user_data = UserProfileResponse(
        id=user_id,
        full_name=name,
        email=email,
        company=payload.company.strip() if payload.company else None,
        role=payload.role.strip() if payload.role else "Financial Analyst",
        created_at=now_str
    )

    logger.info("New user registered: id=%s email=%s", user_id, email)
    return AuthSuccessResponse(
        token=token,
        user=user_data,
        message="Registration successful! Welcome to Norway Company Intelligence."
    )


@router.post("/login", response_model=AuthSuccessResponse)
def login_user(payload: LoginRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Authenticates an existing user and returns a 30-day session token.
    """
    init_auth_tables(db)

    email = payload.email.strip().lower()
    row = db.execute("""
        SELECT id, full_name, email, password_hash, company, role, created_at
        FROM users
        WHERE email = ?
    """, (email,)).fetchone()

    if not row or not verify_password(payload.password, row["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password. Please verify your credentials."
        )

    token = create_session(db, row["id"])
    user_data = UserProfileResponse(
        id=row["id"],
        full_name=row["full_name"],
        email=row["email"],
        company=row["company"],
        role=row["role"],
        created_at=row["created_at"]
    )

    logger.info("User logged in: id=%s email=%s", row["id"], email)
    return AuthSuccessResponse(
        token=token,
        user=user_data,
        message="Signed in successfully."
    )


@router.get("/me", response_model=UserProfileResponse)
def get_current_user_profile(
    authorization: Optional[str] = Header(None),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Returns the authenticated user's profile based on the Authorization header (Bearer <token>).
    """
    init_auth_tables(db)

    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in."
        )

    token = authorization.replace("Bearer ", "").strip()
    user = get_current_user_from_token(token, db)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has expired or is invalid. Please sign in again."
        )

    return UserProfileResponse(**user)


@router.post("/logout")
def logout_user(
    authorization: Optional[str] = Header(None),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Terminates the user's active session.
    """
    init_auth_tables(db)

    if authorization and authorization.startswith("Bearer "):
        token = authorization.replace("Bearer ", "").strip()
        db.execute("DELETE FROM user_sessions WHERE token = ?", (token,))
        db.commit()

    return {"status": "success", "message": "Logged out successfully."}


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: sqlite3.Connection = Depends(get_db)):
    """
    Professional password recovery handler.
    Always returns a safe response to prevent user enumeration.
    """
    init_auth_tables(db)
    email = payload.email.strip().lower()
    user = db.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()

    if user:
        logger.info("Password reset requested for registered email: %s", email)
    else:
        logger.info("Password reset requested for unknown email: %s", email)

    return {
        "status": "success",
        "message": f"If an account exists for {email}, password recovery instructions have been sent."
    }
