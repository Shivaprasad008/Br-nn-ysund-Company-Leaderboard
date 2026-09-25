"""Backwards-compatible facade for auth router.
Delegates to backend.domains.auth.
"""
from backend.domains.auth import router, init_auth_tables, get_current_user

__all__ = ["router", "init_auth_tables", "get_current_user"]
