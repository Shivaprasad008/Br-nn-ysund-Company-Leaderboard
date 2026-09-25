"""Core database connection management and dependency injection."""
from __future__ import annotations

import sqlite3
import os
from typing import Generator
from data_pipeline.database import get_connection, init_db, DEFAULT_DB_PATH
from backend.core.config import DATABASE_URL


def get_db() -> Generator[sqlite3.Connection, None, None]:
    """FastAPI dependency that provides a database connection and ensures it closes."""
    # Check if DATABASE_URL is set in environment or custom path
    custom_path = os.getenv("DATABASE_URL")
    if custom_path:
        path = custom_path.replace("sqlite:///", "")
        conn = get_connection(path)
    else:
        conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()
