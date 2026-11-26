"""Dataset upload, validation, comparison, domain selection, AI screening, and confirmation APIs.

Domain-aware upload flow:
  1. POST /imports/upload  → upload file with domain selection → returns import_id
  2. POST /imports/{id}/screen  → AI screens content vs selected domain
  3. GET  /imports/{id}/preview → view parsed rows
  4. POST /imports/{id}/validate → deterministic field validation
  5. GET  /imports/{id}/comparison → old vs new data diff
  6. POST /imports/{id}/confirm → user-confirmed final import

AI is advisory only — it never approves, publishes, or overwrites official records.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import time
from pathlib import PurePath
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, Form
from fastapi.responses import FileResponse, StreamingResponse
from backend.core.database import get_db, get_connection
from backend.core.config import (
    MAX_UPLOAD_BYTES, ALLOWED_EXTENSIONS, MIME_TYPES_BY_EXTENSION,
    OPENAI_API_KEY, OPENAI_MODEL
)
from backend.domains.imports.service import (
    _normalise_row, _parse_bytes, confirm_import, validate_rows,
)
from backend.domains.imports.storage import (
    save_uploaded_document, get_uploaded_document_path, list_uploaded_documents, sanitize_filename
)
from backend.domains.imports.ai_screening import screen_dataset, SUPPORTED_DOMAINS
from backend.domains.imports.ai_agent import run_agent_pipeline

router = APIRouter(prefix="/api", tags=["Imports"])

DOMAIN_DISPLAY_NAMES = {
    "company_information": "Company Information",
    "financial_data": "Financial Data",
    "advertisement": "Advertisement",
    "other": "Other / Custom Dataset",
}


def _get_import(db: sqlite3.Connection, import_id: int):
    row = db.execute("SELECT * FROM imports WHERE id=?", (import_id,)).fetchone()
    if not row:
        raise HTTPException(404, "Import not found")
    return row


def _ensure_domain_column(db: sqlite3.Connection) -> None:
    """Idempotent migration: ensures domain column exists on imports table."""
    try:
        db.execute("ALTER TABLE imports ADD COLUMN domain TEXT NOT NULL DEFAULT 'financial_data'")
        db.commit()
    except Exception:
        pass  # Column already exists
    try:
        db.execute("ALTER TABLE imports ADD COLUMN domain_display TEXT")
        db.commit()
    except Exception:
        pass
    try:
        db.execute("ALTER TABLE imports ADD COLUMN ai_screening_status TEXT DEFAULT 'pending'")
        db.commit()
    except Exception:
        pass
    try:
        db.execute("ALTER TABLE imports ADD COLUMN ai_screening_result TEXT")
        db.commit()
    except Exception:
        pass
    try:
        db.execute("ALTER TABLE imports ADD COLUMN uploaded_by TEXT")
        db.commit()
    except Exception:
        pass


@router.get("/imports/domains")
def list_domains():
    """Returns the list of supported upload domains."""
    return {
        "domains": [
            {
                "id": d,
                "display_name": DOMAIN_DISPLAY_NAMES.get(d, d),
                "description": _domain_description(d),
            }
            for d in SUPPORTED_DOMAINS
        ]
    }


def _domain_description(domain: str) -> str:
    descriptions = {
        "company_information": "Company registration, organisation number, address, industry, status, legal form, and company details.",
        "financial_data": "Revenue, profit, assets, liabilities, employees, financial year, and annual account data.",
        "advertisement": "Sponsored company advertisements, promotional content, logo, description, CTA, and sponsorship details.",
        "other": "Other supported structured information or custom datasets.",
    }
    return descriptions.get(domain, "")


@router.post("/imports/upload", status_code=201)
async def upload_import(
    file: UploadFile = File(...),
    domain: str = Form("financial_data"),
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Upload a dataset file with a domain selection.
    The domain determines which validation rules and AI screening are applied.
    """
    # Validate domain
    if domain not in SUPPORTED_DOMAINS:
        raise HTTPException(400, f"Invalid domain '{domain}'. Supported: {', '.join(SUPPORTED_DOMAINS)}")

    original_filename = file.filename or ""
    try:
        filename = sanitize_filename(original_filename)
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

    ext = PurePath(filename).suffix.lower()
    if file.content_type not in MIME_TYPES_BY_EXTENSION.get(ext, set()):
        raise HTTPException(415, f"Unsupported media type '{file.content_type}' for extension '{ext}'")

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

    # Ensure domain columns exist (idempotent migration)
    _ensure_domain_column(db)

    try:
        cur = db.execute(
            "INSERT INTO imports(filename, media_type, sha256, row_count, domain, domain_display, ai_screening_status) VALUES(?,?,?,?,?,?,?)",
            (filename, file.content_type, digest, len(raw_rows), domain, DOMAIN_DISPLAY_NAMES.get(domain, domain), "pending")
        )
        import_id = cur.lastrowid
    except sqlite3.IntegrityError:
        # File with identical SHA256 was previously uploaded. Re-use existing record and refresh rows.
        existing = db.execute("SELECT id FROM imports WHERE sha256 = ?", (digest,)).fetchone()
        if existing:
            import_id = existing[0]
            db.execute("DELETE FROM import_rows WHERE import_id = ?", (import_id,))
            db.execute(
                """UPDATE imports 
                   SET filename = ?, media_type = ?, row_count = ?, domain = ?, 
                       domain_display = ?, status = 'uploaded', ai_screening_status = 'pending',
                       validated_at = NULL, confirmed_at = NULL
                   WHERE id = ?""",
                (filename, file.content_type, len(raw_rows), domain, DOMAIN_DISPLAY_NAMES.get(domain, domain), import_id)
            )
        else:
            alt_digest = f"{digest}_{int(time.time() * 1000)}"
            cur = db.execute(
                "INSERT INTO imports(filename, media_type, sha256, row_count, domain, domain_display, ai_screening_status) VALUES(?,?,?,?,?,?,?)",
                (filename, file.content_type, alt_digest, len(raw_rows), domain, DOMAIN_DISPLAY_NAMES.get(domain, domain), "pending")
            )
            import_id = cur.lastrowid

    saved_path = save_uploaded_document(import_id, filename, content)

    # Parse and store rows (always store raw; domain-aware validation happens later)
    db.executemany("""
        INSERT INTO import_rows(import_id, row_number, org_number, company_name, financial_year, revenue, operating_profit, annual_result, currency, category_id, category_name, raw_json)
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
        "domain": domain,
        "domain_display": DOMAIN_DISPLAY_NAMES.get(domain, domain),
        "status": "uploaded",
        "ai_screening_status": "pending",
        "row_count": len(raw_rows),
        "saved_path": f"upload/documents/{saved_path.name}",
    }


@router.post("/imports/{import_id}/screen")
def screen_import(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    """
    Run AI screening on an uploaded dataset.

    AI classifies the content, checks compatibility with the selected domain,
    and flags potential mismatches or anomalies.

    AI DOES NOT approve, publish, or modify any records.
    """
    _ensure_domain_column(db)
    imp = _get_import(db, import_id)
    domain = dict(imp).get("domain", "financial_data")

    # Get sample rows for screening
    rows = db.execute(
        "SELECT raw_json FROM import_rows WHERE import_id=? ORDER BY row_number LIMIT 10",
        (import_id,)
    ).fetchall()

    sample_rows: list[dict] = []
    for r in rows:
        try:
            sample_rows.append(json.loads(r["raw_json"]))
        except Exception:
            pass

    columns = list(sample_rows[0].keys()) if sample_rows else []

    result = screen_dataset(
        columns=columns,
        sample_rows=sample_rows,
        selected_domain=domain,
        openai_key=OPENAI_API_KEY or None,
        openai_model=OPENAI_MODEL,
    )

    # Persist screening result
    ai_status = "compatible" if result.get("is_compatible") else ("mismatch" if result.get("mismatch_detected") else "review_required")
    db.execute(
        "UPDATE imports SET ai_screening_status=?, ai_screening_result=? WHERE id=?",
        (ai_status, json.dumps(result, ensure_ascii=False), import_id)
    )
    db.commit()

    return {
        "import_id": import_id,
        "domain": domain,
        "screening": result,
    }


@router.get("/imports")
def list_imports(db: sqlite3.Connection = Depends(get_db)):
    _ensure_domain_column(db)
    rows = db.execute("SELECT * FROM imports ORDER BY id DESC").fetchall()
    return [dict(row) for row in rows]


@router.get("/imports/storage/files")
def get_stored_documents():
    """List documents saved in the dedicated upload/documents directory."""
    return {"directory": "upload/documents", "files": list_uploaded_documents()}


@router.get("/imports/{import_id}")
def get_import(import_id: int, db: sqlite3.Connection = Depends(get_db)):
    _ensure_domain_column(db)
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
    imp = _get_import(db, import_id)
    domain = dict(imp).get("domain", "financial_data")

    # Advertisement domain has separate routing — do not inject into financial pipeline
    if domain == "advertisement":
        raise HTTPException(
            400,
            "Advertisement data must be processed through the advertisement workflow, not the financial import pipeline."
        )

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


@router.post("/imports/{import_id}/agent/run")
def run_agent(
    import_id: int,
    db: sqlite3.Connection = Depends(get_db)
):
    """
    Run the full AI agent pipeline on an already-uploaded import.
    Streams Server-Sent Events (text/event-stream) with real-time stage updates.

    Stages emitted: init → screen → map_fields → validate → assess → confirm
    Each event is a JSON-encoded stage object: {stage, status, message, data}

    SAFETY: Agent never auto-confirms if error_count > 0 or domain == 'advertisement'.
    """
    _ensure_domain_column(db)
    _get_import(db, import_id)  # Raises 404 if not found

    def event_stream():
        import json as _json
        stream_conn = get_connection()
        try:
            for event in run_agent_pipeline(
                import_id=import_id,
                db=stream_conn,
                openai_key=OPENAI_API_KEY or None,
                openai_model=OPENAI_MODEL,
            ):
                yield f"data: {_json.dumps(event, ensure_ascii=False)}\n\n"
        except Exception as exc:
            err = {"stage": "error", "status": "error", "message": str(exc), "data": {}}
            yield f"data: {_json.dumps(err)}\n\n"
        finally:
            try:
                stream_conn.close()
            except Exception:
                pass
            yield "data: {\"stage\": \"done\", \"status\": \"done\", \"message\": \"Agent pipeline finished.\", \"data\": {}}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Connection": "keep-alive",
        }
    )
