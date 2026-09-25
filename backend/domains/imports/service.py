"""Dataset import confirmation, row normalization, and growth calculation service."""
from __future__ import annotations

import json
import sqlite3
from typing import Any

from data_pipeline.normalize import (
    normalize_org_number, normalize_currency, normalize_search_text, parse_float_safe
)
from backend.core.config import MAX_UPLOAD_BYTES, ALLOWED_EXTENSIONS, MIME_TYPES_BY_EXTENSION
from backend.domains.imports.parsers import parse_document_bytes
from backend.domains.imports.validator import validate_rows
from backend.domains.imports.recalculator import recalculate_rankings
from backend.domains.imports.storage import save_uploaded_document, sanitize_filename

# Backwards-compatible aliases
_parse_bytes = parse_document_bytes


def _value(row: dict[str, Any], *names: str) -> Any:
    lowered = {str(k).strip().lower(): v for k, v in row.items()}
    for name in names:
        if name.lower() in lowered:
            return lowered[name.lower()]
    return None


def _normalise_row(row: dict[str, Any]) -> dict[str, Any]:
    org = normalize_org_number(_value(row, "org_number", "orgnr", "organisasjonsnummer", "organization_number"))
    name = str(_value(row, "name", "company_name", "navn") or "").strip()
    year_raw = _value(row, "financial_year", "year", "år", "regnskapsår")
    try:
        year = int(float(year_raw)) if year_raw not in (None, "") else None
    except (TypeError, ValueError):
        year = None
    return {
        "org_number": org,
        "company_name": name,
        "financial_year": year,
        "revenue": parse_float_safe(_value(row, "revenue", "operating_revenue", "driftsinntekter", "sumdriftsinntekter")),
        "operating_profit": parse_float_safe(_value(row, "operating_profit", "operating_result", "driftsresultat")),
        "annual_result": parse_float_safe(_value(row, "annual_result", "net_income", "årsresultat")),
        "currency": normalize_currency(str(_value(row, "currency", "valuta") or "NOK")),
        "category_id": str(_value(row, "category_id", "category", "kategori") or "other").strip() or "other",
        "category_name": str(_value(row, "category_name", "category", "kategori") or "Other").strip() or "Other",
        "raw": row,
    }


def growth(values: list[tuple[int, float | None]]) -> dict[str, Any]:
    """Calculate year-over-year percentage growth between the two latest reporting years."""
    ordered = sorted(((year, value) for year, value in values if value is not None), reverse=True)
    if len(ordered) < 2:
        return {"value": None, "from_year": None, "to_year": None, "reason": "insufficient_data"}
    latest_year, latest = ordered[0]
    previous_year, previous = ordered[1]
    if previous == 0:
        return {"value": None, "from_year": previous_year, "to_year": latest_year, "reason": "zero_baseline"}
    return {
        "value": round((latest - previous) / abs(previous) * 100, 2),
        "from_year": previous_year,
        "to_year": latest_year,
        "reason": None
    }


def confirm_import(conn: sqlite3.Connection, import_id: int) -> dict[str, Any]:
    """Persists validated import rows into official companies and financial_records tables."""
    imp = conn.execute("SELECT * FROM imports WHERE id=?", (import_id,)).fetchone()
    if not imp:
        raise KeyError("import not found")
    rows = conn.execute(
        "SELECT * FROM import_rows WHERE import_id=? AND validation_status='valid'",
        (import_id,)
    ).fetchall()

    with conn:
        for row in rows:
            category_id = row["category_id"] or "other"
            category_name = row["category_name"] or "Other"
            conn.execute("""
                INSERT INTO companies(org_number,name,name_normalized,category_id,category_name)
                VALUES (?,?,?,?,?)
                ON CONFLICT(org_number) DO UPDATE SET name=excluded.name,name_normalized=excluded.name_normalized,
                    category_id=excluded.category_id,category_name=excluded.category_name,updated_at=datetime('now')
            """, (row["org_number"], row["company_name"], normalize_search_text(row["company_name"]), category_id, category_name))
            conn.execute("""
                INSERT OR IGNORE INTO financial_records(org_number,financial_year,revenue,operating_profit,annual_result,currency,extraction_status,source_api,source_reference_id)
                VALUES (?,?,?,?,?,?,?,'import',?)
            """, (row["org_number"], row["financial_year"], row["revenue"], row["operating_profit"], row["annual_result"], row["currency"], "valid", f"import:{import_id}:{row['id']}"))
            conn.execute(
                "INSERT INTO company_events(org_number,import_id,event_type,details) VALUES (?,?,?,?)",
                (row["org_number"], import_id, "import_confirmed", json.dumps({"row_id": row["id"]}))
            )
            conn.execute(
                "INSERT INTO company_sources(org_number,import_id,source_type,source_reference) VALUES (?,?,?,?)",
                (row["org_number"], import_id, "upload", f"import:{import_id}")
            )
        recalculate_rankings(conn, import_id)
        conn.execute("UPDATE imports SET status='confirmed', confirmed_at=datetime('now') WHERE id=?", (import_id,))

    return {"import_id": import_id, "confirmed_rows": len(rows), "status": "confirmed"}
