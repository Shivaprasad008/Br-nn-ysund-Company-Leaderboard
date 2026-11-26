"""Database queries and persistence repository for users and sessions."""
from __future__ import annotations

import hashlib
import hmac
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

SESSION_DURATION_DAYS = 30
OTP_EXPIRY_MINUTES = 10
OTP_MAX_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS = 60
OTP_MAX_RESENDS = 5


def init_auth_tables(conn: sqlite3.Connection) -> None:
    """Ensures users, user_sessions, and email_verifications tables exist with proper indexes."""
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        company TEXT,
        role TEXT,
        email_verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)
    # Migration: add email_verified column if it doesn't exist (idempotent)
    try:
        cur.execute("ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 0;")
        conn.commit()
    except Exception:
        pass  # Column already exists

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

    cur.execute("""
    CREATE TABLE IF NOT EXISTS email_verifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        email TEXT NOT NULL,
        otp_hash TEXT NOT NULL,
        otp_expires_at TEXT NOT NULL,
        attempt_count INTEGER NOT NULL DEFAULT 0,
        resend_count INTEGER NOT NULL DEFAULT 0,
        last_resend_at TEXT,
        verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_ev_user_id ON email_verifications(user_id);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_ev_email ON email_verifications(email);")
    conn.commit()


def get_user_by_email(conn: sqlite3.Connection, email: str) -> Optional[sqlite3.Row]:
    cur = conn.cursor()
    cur.execute("SELECT * FROM users WHERE email = ? COLLATE NOCASE", (email.strip(),))
    return cur.fetchone()


def get_user_by_id(conn: sqlite3.Connection, user_id: str) -> Optional[sqlite3.Row]:
    cur = conn.cursor()
    cur.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    return cur.fetchone()


def create_user(
    conn: sqlite3.Connection, full_name: str, email: str, password_hash: str,
    company: Optional[str] = None, role: Optional[str] = None,
    email_verified: bool = False
) -> str:
    user_id = str(uuid.uuid4())
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO users (id, full_name, email, password_hash, company, role, email_verified)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (user_id, full_name.strip(), email.strip().lower(), password_hash, company, role, int(email_verified)))
    conn.commit()
    return user_id


# ---------------------------------------------------------------------------
# OTP / Email Verification
# ---------------------------------------------------------------------------

def _hash_otp(otp: str) -> str:
    """One-way hash for OTP storage — SHA-256 based."""
    return hashlib.sha256(otp.encode("utf-8")).hexdigest()


def generate_otp() -> str:
    """Generates a cryptographically secure 6-digit numeric OTP."""
    return "{:06d}".format(secrets.randbelow(1_000_000))


def create_email_verification(conn: sqlite3.Connection, user_id: str, email: str) -> str:
    """
    Creates a new email verification record with a hashed OTP.
    Invalidates any previous pending verification for this user.
    Returns the PLAINTEXT OTP (to be emailed — never logged).
    """
    otp = generate_otp()
    otp_hash = _hash_otp(otp)
    expires_at = (datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)).isoformat()

    cur = conn.cursor()
    # Invalidate previous verifications for this user
    cur.execute("DELETE FROM email_verifications WHERE user_id = ? AND verified = 0", (user_id,))
    cur.execute("""
        INSERT INTO email_verifications (user_id, email, otp_hash, otp_expires_at)
        VALUES (?, ?, ?, ?)
    """, (user_id, email.strip().lower(), otp_hash, expires_at))
    conn.commit()
    return otp


def verify_email_otp(
    conn: sqlite3.Connection, user_id: str, otp_candidate: str
) -> tuple[bool, str]:
    """
    Verifies the OTP for a user.
    Returns (success: bool, message: str).
    Enforces: expiry, attempt limits, no reuse.
    """
    cur = conn.cursor()
    row = cur.execute(
        "SELECT * FROM email_verifications WHERE user_id = ? AND verified = 0 ORDER BY id DESC LIMIT 1",
        (user_id,)
    ).fetchone()

    if not row:
        return False, "No pending verification found. Please request a new code."

    # Check expiry
    try:
        expires_at = datetime.fromisoformat(row["otp_expires_at"])
        if datetime.now(timezone.utc) > expires_at:
            cur.execute("DELETE FROM email_verifications WHERE id = ?", (row["id"],))
            conn.commit()
            return False, "Verification code has expired. Please request a new code."
    except Exception:
        return False, "Invalid verification record. Please request a new code."

    # Check attempt limit
    if row["attempt_count"] >= OTP_MAX_ATTEMPTS:
        return False, "Too many failed attempts. Please request a new code."

    # Increment attempt count
    cur.execute(
        "UPDATE email_verifications SET attempt_count = attempt_count + 1 WHERE id = ?",
        (row["id"],)
    )

    # Constant-time comparison
    expected_hash = row["otp_hash"]
    candidate_hash = _hash_otp(otp_candidate.strip())
    if not hmac.compare_digest(expected_hash, candidate_hash):
        conn.commit()
        remaining = OTP_MAX_ATTEMPTS - row["attempt_count"] - 1
        return False, f"Invalid verification code. {remaining} attempt(s) remaining."

    # Mark as verified
    cur.execute(
        "UPDATE email_verifications SET verified = 1 WHERE id = ?",
        (row["id"],)
    )
    # Activate user's email
    cur.execute(
        "UPDATE users SET email_verified = 1, updated_at = datetime('now') WHERE id = ?",
        (user_id,)
    )
    conn.commit()
    return True, "Email verified successfully."


def can_resend_otp(conn: sqlite3.Connection, user_id: str) -> tuple[bool, str]:
    """
    Checks if the user can request a new OTP.
    Returns (allowed: bool, reason: str).
    """
    cur = conn.cursor()
    row = cur.execute(
        "SELECT * FROM email_verifications WHERE user_id = ? AND verified = 0 ORDER BY id DESC LIMIT 1",
        (user_id,)
    ).fetchone()

    if not row:
        return True, "ok"  # No record; first send is allowed

    # Check maximum resend count
    if row["resend_count"] >= OTP_MAX_RESENDS:
        return False, "Maximum resend limit reached. Please contact support."

    # Check cooldown
    if row["last_resend_at"]:
        try:
            last_resend = datetime.fromisoformat(row["last_resend_at"])
            elapsed = (datetime.now(timezone.utc) - last_resend).total_seconds()
            if elapsed < OTP_RESEND_COOLDOWN_SECONDS:
                wait = int(OTP_RESEND_COOLDOWN_SECONDS - elapsed)
                return False, f"Please wait {wait} seconds before requesting another code."
        except Exception:
            pass

    return True, "ok"


def record_resend(conn: sqlite3.Connection, user_id: str) -> None:
    """Updates resend timestamp and count for rate limiting."""
    conn.execute(
        "UPDATE email_verifications SET resend_count = resend_count + 1, last_resend_at = ? WHERE user_id = ? AND verified = 0",
        (datetime.now(timezone.utc).isoformat(), user_id)
    )
    conn.commit()


def create_session(conn: sqlite3.Connection, user_id: str, token: str) -> str:
    expires_at = (datetime.now(timezone.utc) + timedelta(days=SESSION_DURATION_DAYS)).isoformat()
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO user_sessions (token, user_id, expires_at)
        VALUES (?, ?, ?)
    """, (token, user_id, expires_at))
    conn.commit()
    return expires_at


def get_user_from_token(conn: sqlite3.Connection, token: str) -> Optional[sqlite3.Row]:
    cur = conn.cursor()
    cur.execute("""
        SELECT u.*, s.expires_at
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = ?
    """, (token,))
    row = cur.fetchone()
    if not row:
        return None
    try:
        expires_at = datetime.fromisoformat(row["expires_at"])
        if datetime.now(timezone.utc) > expires_at:
            cur.execute("DELETE FROM user_sessions WHERE token = ?", (token,))
            conn.commit()
            return None
    except Exception:
        pass
    return row


def delete_session(conn: sqlite3.Connection, token: str) -> None:
    cur = conn.cursor()
    cur.execute("DELETE FROM user_sessions WHERE token = ?", (token,))
    conn.commit()
