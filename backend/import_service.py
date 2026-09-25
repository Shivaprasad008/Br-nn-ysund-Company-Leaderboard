"""Secure, deterministic dataset import and comparison service."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import re
from datetime import datetime
from typing import Any

from data_pipeline.normalize import normalize_org_number, normalize_currency, normalize_search_text, parse_float_safe
from data_pipeline.validate import validate_financial_record

MAX_UPLOAD_BYTES = 25 * 1024 * 1024
ALLOWED_EXTENSIONS = {".csv", ".json", ".xlsx", ".xls", ".pdf"}
ALLOWED_MIME_TYPES = {
    "text/csv", "application/csv", "application/json", "text/json",
    "application/pdf", "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
}
MIME_TYPES_BY_EXTENSION = {
    ".csv": {"text/csv", "application/csv"},
    ".json": {"application/json", "text/json"},
    ".xlsx": {"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"},
    ".xls": {"application/vnd.ms-excel"},
    ".pdf": {"application/pdf"},
}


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


def _parse_bytes(filename: str, content: bytes) -> list[dict[str, Any]]:
    ext = filename.lower().rsplit(".", 1)[-1] if "." in filename else ""
    if ext == "csv":
        text = content.decode("utf-8-sig")
        return list(csv.DictReader(io.StringIO(text)))
    if ext == "json":
        value = json.loads(content.decode("utf-8-sig"))
        if isinstance(value, dict):
            value = value.get("rows", value.get("data", [value]))
        if not isinstance(value, list) or not all(isinstance(item, dict) for item in value):
            raise ValueError("JSON must contain an array of objects")
        return value
    if ext in {"xlsx", "xls"}:
        try:
            import pandas as pd  # type: ignore
        except ImportError as exc:
            raise RuntimeError("Spreadsheet support is unavailable; install the backend requirements") from exc
        frame = pd.read_excel(io.BytesIO(content))
        return frame.where(frame.notna(), None).to_dict(orient="records")
    if ext == "pdf":
        try:
            from pypdf import PdfReader  # type: ignore
        except ImportError as exc:
            raise RuntimeError("PDF support is unavailable; install the backend requirements") from exc
        text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(content)).pages)
        rows = []
        for line in text.splitlines():
            match = re.search(r"(?P<org>\d{3}[\s.-]?\d{3}[\s.-]?\d{3}).*?(?P<year>20\d{2}).*?(?P<revenue>-?[\d\s,.]+)", line)
            if match:
                rows.append({"org_number": match.group("org"), "financial_year": match.group("year"), "revenue": match.group("revenue").replace(" ", "").replace(",", ".")})
        return rows
    raise ValueError("Unsupported file extension")


def validate_rows(conn, import_id: int) -> dict[str, Any]:
    rows = conn.execute("SELECT * FROM import_rows WHERE import_id = ? ORDER BY row_number", (import_id,)).fetchall()
    seen: dict[tuple[str | None, int | None], int] = {}
    valid = duplicates = conflicts = errors = 0
    for row in rows:
        item = dict(row)
        issues: list[str] = []
        key = (item["org_number"], item["financial_year"])
        duplicate_of = seen.get(key)
        if duplicate_of:
            issues.append("duplicate organization/year in upload")
            duplicates += 1
        elif key[0] and key[1]:
            seen[key] = item["id"]
        if not item["org_number"]:
            issues.append("invalid or missing organization number")
        if not item["company_name"]:
            issues.append("missing company name")
        quality = validate_financial_record(item, has_records=True)
        if quality["status"] == "missing":
            issues.append(quality["reason"])
        if item["financial_year"] is None or not 1900 <= item["financial_year"] <= datetime.now().year + 1:
            issues.append("invalid financial year")
        existing = conn.execute(
            "SELECT revenue, operating_profit, annual_result FROM financial_records WHERE org_number = ? AND financial_year = ? ORDER BY id DESC LIMIT 1",
            key,
        ).fetchone() if key[0] and key[1] else None
        conflict_fields = []
        if existing:
            for field in ("revenue", "operating_profit", "annual_result"):
                if existing[field] is not None and item[field] is not None and float(existing[field]) != float(item[field]):
                    conflict_fields.append(field)
            if conflict_fields:
                conflicts += 1
        status = "valid" if not issues else "error"
        if status == "valid":
            valid += 1
        else:
            errors += 1
        conn.execute(
            "UPDATE import_rows SET validation_status=?, validation_errors=?, duplicate_of=?, conflict_fields=? WHERE id=?",
            (status, json.dumps(issues), duplicate_of, json.dumps(conflict_fields), item["id"]),
        )
    conn.execute(
        "UPDATE imports SET status='validated', valid_count=?, duplicate_count=?, conflict_count=?, error_count=?, validated_at=datetime('now') WHERE id=?",
        (valid, duplicates, conflicts, errors, import_id),
    )
    conn.commit()
    return {"valid_count": valid, "duplicate_count": duplicates, "conflict_count": conflicts, "error_count": errors}


def growth(values: list[tuple[int, float | None]]) -> dict[str, Any]:
    ordered = sorted(((year, value) for year, value in values if value is not None), reverse=True)
    if len(ordered) < 2:
        return {"value": None, "from_year": None, "to_year": None, "reason": "insufficient_data"}
    latest_year, latest = ordered[0]
    previous_year, previous = ordered[1]
    if previous == 0:
        return {"value": None, "from_year": previous_year, "to_year": latest_year, "reason": "zero_baseline"}
    return {"value": round((latest - previous) / abs(previous) * 100, 2), "from_year": previous_year, "to_year": latest_year, "reason": None}


def recalculate_rankings(conn, import_id: int) -> None:
    conn.execute("DELETE FROM ranking_history WHERE import_id = ?", (import_id,))
    rows = conn.execute("""
        SELECT f.org_number, f.financial_year, f.revenue, c.category_id,
               DENSE_RANK() OVER (PARTITION BY f.financial_year ORDER BY f.revenue DESC) AS national_rank,
               DENSE_RANK() OVER (PARTITION BY f.financial_year, c.category_id ORDER BY f.revenue DESC) AS category_rank
        FROM financial_records f JOIN companies c ON c.org_number=f.org_number
        WHERE f.revenue IS NOT NULL AND f.revenue > 0
    """).fetchall()
    conn.executemany(
        "INSERT INTO ranking_history(org_number, import_id, financial_year, revenue, rank_overall, rank_category) VALUES (?,?,?,?,?,?)",
        [(r["org_number"], import_id, r["financial_year"], r["revenue"], r["national_rank"], r["category_rank"]) for r in rows],
    )


def confirm_import(conn, import_id: int) -> dict[str, Any]:
    imp = conn.execute("SELECT * FROM imports WHERE id=?", (import_id,)).fetchone()
    if not imp:
        raise KeyError("import not found")
    rows = conn.execute("SELECT * FROM import_rows WHERE import_id=? AND validation_status='valid'", (import_id,)).fetchall()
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
            conn.execute("INSERT INTO company_events(org_number,import_id,event_type,details) VALUES (?,?,?,?)", (row["org_number"], import_id, "import_confirmed", json.dumps({"row_id": row["id"]})))
            conn.execute("INSERT INTO company_sources(org_number,import_id,source_type,source_reference) VALUES (?,?,?,?)", (row["org_number"], import_id, "upload", f"import:{import_id}"))
        recalculate_rankings(conn, import_id)
        conn.execute("UPDATE imports SET status='confirmed', confirmed_at=datetime('now') WHERE id=?", (import_id,))
    return {"import_id": import_id, "confirmed_rows": len(rows), "status": "confirmed"}
