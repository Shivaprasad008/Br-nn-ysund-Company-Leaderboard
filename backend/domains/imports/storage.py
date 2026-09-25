"""Dedicated document storage service for uploaded files.

Manages persisting, verifying, and retrieving uploaded spreadsheets, PDFs,
and data files inside the dedicated uploads/ directory.
"""
from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Optional
from backend.core.config import UPLOADS_DIR, SAMPLES_DIR, ALLOWED_EXTENSIONS


def sanitize_filename(filename: str) -> str:
    """Ensure filename contains no path traversal elements and adheres to whitelist."""
    base = os.path.basename(filename or "")
    if base != filename or "/" in filename or "\\" in filename:
        raise ValueError("Unsafe filename path traversal detected")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._ -]{0,180}", base):
        raise ValueError("Filename contains unsupported characters or is too long")
    ext = Path(base).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise ValueError(f"File extension '{ext}' is not supported")
    return base


def save_uploaded_document(import_id: int, original_filename: str, content: bytes) -> Path:
    """Safely store uploaded file in the dedicated uploads/documents directory."""
    safe_name = sanitize_filename(original_filename)
    stored_name = f"import_{import_id}_{safe_name}"
    file_path = UPLOADS_DIR / stored_name
    with open(file_path, "wb") as f:
        f.write(content)
    return file_path


def get_uploaded_document_path(import_id: int, original_filename: str) -> Optional[Path]:
    """Retrieve the physical path of an uploaded document if it exists."""
    safe_name = sanitize_filename(original_filename)
    stored_name = f"import_{import_id}_{safe_name}"
    file_path = UPLOADS_DIR / stored_name
    if file_path.is_file():
        return file_path
    # Check directly by name or pattern
    for candidate in UPLOADS_DIR.glob(f"import_{import_id}_*"):
        if candidate.is_file():
            return candidate
    return None


def list_uploaded_documents() -> list[dict]:
    """List all stored documents currently in the dedicated uploads directory."""
    documents = []
    if not UPLOADS_DIR.exists():
        return documents
    for file in sorted(UPLOADS_DIR.iterdir()):
        if file.is_file() and not file.name.startswith("."):
            stat = file.stat()
            documents.append({
                "filename": file.name,
                "size_bytes": stat.st_size,
                "modified_at": stat.st_mtime,
                "path": str(file.resolve())
            })
    return documents
