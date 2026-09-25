"""Core shared utilities, configuration, and database dependencies."""
from backend.core.config import UPLOAD_DIR, UPLOADS_DIR, SAMPLES_DIR, PROJECT_ROOT
from backend.core.database import get_db

__all__ = ["UPLOAD_DIR", "UPLOADS_DIR", "SAMPLES_DIR", "PROJECT_ROOT", "get_db"]
