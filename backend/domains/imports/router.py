"""Dataset upload, validation, comparison, document storage, and confirmation APIs."""
from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
from pathlib import PurePath

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from backend.core.database import get_db
from backend.core.config import MAX_UPLOAD_BYTES, ALLOWED_EXTENSIONS, MIME_TYPES_BY_EXTENSION
from backend.domains.imports.service import (
    _normalise_row, _parse_bytes, confirm_import, validate_rows,
)
from backend.domains.imports.storage import (
    save_uploaded_document, get_uploaded_document_path, list_uploaded_documents, sanitize_filename
)

router = APIRouter(prefix="/api", tags=["Imports"])


def _get_import(db: sqlite3.Connection, import_id: int):
    row = db.execute("SELECT * FROM imports WHERE id=?", (import_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Import not found")
    return row


@router.post("/imports/upload", status_code=201)
async def upload_import(file: UploadFile = File(...), db: sqlite3.Connection = Depends(get_db)):
    original_filename = file.filename or ""
    try:
        filename = sanitize_filename(original_filename)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

    ext = PurePath(filename).suffix.lower()
    if file.content_type not in MIME_TYPES_BY_EXTENSION.get(ext, set()):
        raise HTTPException(415, "Unsupported media type")
    content = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Upload exceeds 25 MiB limit")
    digest = hashlib.sha256(content).hexdigest()
    try:
        raw_rows = _parse_bytes(filename, content)
    except RuntimeError as exc:
        raise HTTPException(415, str(exc)) from exc
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        raise HTTPException(422, f"Unable to parse upload: {exc}") from exc
    if not raw_rows:
        raise HTTPException(422, "Upload contains no data rows")
    try:
        cur = db.execute(
            "INSERT INTO imports(filename,media_type,sha256,row_count) VALUES(?,?,?,?)",
            (filename, file.content_type, digest, len(raw_rows))
        )
    except sqlite3.IntegrityError as exc:
        raise HTTPException(409, "This file has already been uploaded") from exc
    import_id = cur.lastrowid

    # Persist the file safely into the dedicated upload/documents directory
    saved_path = save_uploaded_document(import_id, filename, content)

    db.executemany("""
        INSERT INTO import_rows(import_id,row_number,org_number,company_name,financial_year,revenue,operating_profit,annual_result,currency,category_id,category_name,raw_json)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?)
    """, [
        (
            import_id, n, row["org_number"], row["company_name"],
            row["financial_year"], row["revenue"], row["operating_profit"],
            row["annual_result"], row["currency"], row["category_id"],
            row["category_name"], json.dumps(row["raw"], ensure_ascii=False)
        )
        for n, raw in enumerate(raw_rows, 1)
        for row in [_normalise_row(raw)]
    ])
    db.commit()
    return {
        "id": import_id,
        "filename": filename,
        "status": "uploaded",
        "row_count": len(raw_rows),
        "saved_path": f"upload/documents/{saved_path.name}"
    }


@router.get("/imports")
def list_imports(db: sqlite3.Connection = Depends(get_db)):
    return [dict(row) for row in db.execute("SELECT * FROM imports ORDER BY id DESC").fetchall()]


@router.get("/imports/storage/files")
def get_stored_documents():
    """List documents saved in the dedicated upload/documents directory."""
    return {"directory": "upload/documents", "files": list_uploaded_documents()}


@router.get("/imports/{import_id}")
def get_import(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    return dict(_get_import(db, import_id))


@router.get("/imports/{import_id}/file")
def download_import_file(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    """Retrieve the physical uploaded document from the dedicated upload/documents directory."""
    imp = _get_import(db, import_id)
    filename = imp["filename"]
    path = get_uploaded_document_path(import_id, filename)
    if not path or not path.exists():
        raise HTTPException(404, "Uploaded document file not found on disk")
    return FileResponse(path=str(path), filename=filename, media_type=imp["media_type"])


@router.get("/imports/{import_id}/preview")
def preview_import(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    _get_import(db, import_id)
    return {
        "import_id": import_id,
        "rows": [
            dict(r)
            for r in db.execute(
                "SELECT * FROM import_rows WHERE import_id=? ORDER BY row_number LIMIT 100",
                (import_id,)
            ).fetchall()
        ]
    }


@router.post("/imports/{import_id}/validate")
def validate_import(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    _get_import(db, import_id)
    return {"import_id": import_id, **validate_rows(db, import_id)}


@router.post("/imports/{import_id}/confirm")
def confirm(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    _get_import(db, import_id)
    result = validate_rows(db, import_id)
    if result["error_count"] or result["duplicate_count"] or result["conflict_count"]:
        raise HTTPException(409, {"message": "Import contains invalid or duplicate rows", **result})
    return confirm_import(db, import_id)


@router.get("/imports/{import_id}/comparison")
def import_comparison(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    _get_import(db, import_id)
    rows = db.execute("""
        SELECT r.*, f.revenue AS old_revenue, f.operating_profit AS old_operating_profit
        FROM import_rows r LEFT JOIN financial_records f ON f.org_number=r.org_number AND f.financial_year=r.financial_year
        WHERE r.import_id=? ORDER BY r.row_number
    """, (import_id,)).fetchall()
    return {"import_id": import_id, "items": [dict(row) for row in rows]}
