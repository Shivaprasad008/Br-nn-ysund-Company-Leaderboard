"""
Database dependency injection for FastAPI backend.
"""
import sqlite3
import os
from typing import Generator
from data_pipeline.database import get_connection, DEFAULT_DB_PATH


def get_db() -> Generator[sqlite3.Connection, None, None]:
    """FastAPI dependency that provides a database connection and ensures it closes."""
    conn = get_connection()
    try:
        yield conn
    finally:
        conn.close()
