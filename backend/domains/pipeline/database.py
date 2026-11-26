"""
Delegation shim — do not modify.
This file previously contained a duplicate of data_pipeline/database.py
where DEFAULT_DB_PATH was incorrectly computed relative to backend/domains/
instead of the project root.

Use the authoritative module:

    from data_pipeline.database import init_db, get_connection, DEFAULT_DB_PATH
"""
from data_pipeline.database import init_db, get_connection, DEFAULT_DB_PATH

__all__ = ["init_db", "get_connection", "DEFAULT_DB_PATH"]
