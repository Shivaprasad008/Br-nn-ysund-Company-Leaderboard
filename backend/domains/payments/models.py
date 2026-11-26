"""Payments domain database schema."""
from __future__ import annotations
import sqlite3

def init_payment_tables(conn: sqlite3.Connection) -> None:
    """Create payments table for tracking verified transactions."""
    cur = conn.cursor()
    cur.execute("""
    CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        advertisement_id TEXT NOT NULL,
        user_id TEXT,
        provider TEXT NOT NULL DEFAULT 'stripe',
        transaction_reference TEXT UNIQUE NOT NULL,
        amount REAL NOT NULL,
        currency TEXT NOT NULL DEFAULT 'NOK',
        status TEXT NOT NULL DEFAULT 'pending',
        provider_response TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (advertisement_id) REFERENCES advertisements(id)
    );
    """)

    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_payments_ad 
    ON payments(advertisement_id);
    """)

    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_payments_reference 
    ON payments(transaction_reference);
    """)

    conn.commit()
