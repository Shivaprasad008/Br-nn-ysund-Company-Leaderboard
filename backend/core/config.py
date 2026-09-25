"""Core application configuration and path management."""
from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = PROJECT_ROOT / "backend"
FRONTEND_DIR = PROJECT_ROOT / "frontend"
UPLOAD_DIR = PROJECT_ROOT / "upload" / "documents"
UPLOADS_DIR = UPLOAD_DIR  # Backwards-compatible alias
SAMPLES_DIR = PROJECT_ROOT / "upload" / "samples"
CONFIG_DIR = PROJECT_ROOT / "config"

# Ensure runtime directories exist
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
SAMPLES_DIR.mkdir(parents=True, exist_ok=True)

# Environment settings
DATABASE_URL = os.getenv("DATABASE_URL", str(PROJECT_ROOT / "norway_leaderboard.db"))
API_HOST = os.getenv("API_HOST", "127.0.0.1")
API_PORT = int(os.getenv("API_PORT", "8000"))
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")

CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]

# AI Configuration
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_TIMEOUT_SECONDS = int(os.getenv("OPENAI_TIMEOUT_SECONDS", "25"))

# Upload limits
MAX_UPLOAD_BYTES = 25 * 1024 * 1024  # 25 MiB
ALLOWED_EXTENSIONS = {".csv", ".json", ".xlsx", ".xls", ".pdf"}
MIME_TYPES_BY_EXTENSION = {
    ".csv": {"text/csv", "application/csv"},
    ".json": {"application/json", "text/json"},
    ".xlsx": {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"},
    ".xls": {"application/vnd.ms-excel"},
    ".pdf": {"application/pdf"},
}
