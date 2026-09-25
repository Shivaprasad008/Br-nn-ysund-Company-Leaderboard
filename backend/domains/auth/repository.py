"""Database queries and persistence repository for users and sessions."""
from __future__ import annotations

import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Optional, Dict, Any

SESSION_DURATION_DAYS = 30


def init_auth_tables(conn: sqlite3.Connection) -> None:
    """Ensures users and user_sessions tables exist with proper indexes."""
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
    company: Optional[str] = None, role: Optional[str] = None
) -> str:
    user_id = str(uuid.uuid4())
    cur = conn.cursor()
    cur.execute("""
        INSERT INTO users (id, full_name, email, password_hash, company, role)
        VALUES (?, ?, ?, ?, ?, ?)
    """, (user_id, full_name.strip(), email.strip().lower(), password_hash, company, role))
    conn.commit()
    return user_id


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
