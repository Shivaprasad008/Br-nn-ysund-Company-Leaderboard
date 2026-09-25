"""Validation rules and conflict detection for imported datasets."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from typing import Any

from data_pipeline.validate import validate_financial_record


def validate_rows(conn: sqlite3.Connection, import_id: int) -> dict[str, Any]:
    """Validates rows against schema, business rules, and detects conflicts with existing filings."""
    rows = conn.execute(
        "SELECT * FROM import_rows WHERE import_id = ? ORDER BY row_number",
        (import_id,)
    ).fetchall()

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
    return {
        "valid_count": valid,
        "duplicate_count": duplicates,
        "conflict_count": conflicts,
        "error_count": errors
    }
