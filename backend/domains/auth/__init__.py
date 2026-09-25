"""Authentication and user management domain."""
from backend.domains.auth.router import router, init_auth_tables

__all__ = ["router", "init_auth_tables"]
