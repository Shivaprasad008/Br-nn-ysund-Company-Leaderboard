"""Backwards-compatible database dependency facade.
Delegates to backend.core.database.
"""
from backend.core.database import get_db, get_connection, DEFAULT_DB_PATH

__all__ = ["get_db", "get_connection", "DEFAULT_DB_PATH"]
