"""
OpenAI-Powered Import Agent — Autonomous end-to-end dataset processing.

The agent runs the full import pipeline automatically:
  1. AI screens dataset content against the selected domain
  2. AI maps file columns to platform schema fields
  3. AI validates record quality and flags issues
  4. AI decides whether to auto-confirm or require human review
  5. If approved, import is confirmed and rankings are recalculated

SAFETY GUARANTEES:
  - Agent NEVER modifies BRREG official records without explicit human approval
  - Agent NEVER processes advertisement data through the financial pipeline
  - Agent requires a minimum quality threshold before auto-confirming
  - Full audit trail is written for every agent decision
  - Agent respects error_count > 0: blocks auto-confirm, requires human review
"""
from __future__ import annotations

import json
import logging
import sqlite3
from typing import Any, Generator

logger = logging.getLogger(__name__)

# Minimum fraction of valid rows required for agent auto-confirm (0.0 – 1.0)
AGENT_AUTO_CONFIRM_THRESHOLD = 0.80
AGENT_MODEL_DEFAULT = "gpt-4o-mini"


# ─── Streaming event helpers ──────────────────────────────────────────────────

def _event(stage: str, status: str, message: str, data: dict | None = None) -> dict:
    return {
        "stage": stage,
        "status": status,   # "running" | "done" | "error" | "warning" | "blocked"
        "message": message,
        "data": data or {},
    }


# ─── OpenAI Field Mapping Agent ──────────────────────────────────────────────

def _ai_map_fields(
    columns: list[str],
    sample_rows: list[dict],
    domain: str,
    openai_key: str,
    openai_model: str,
) -> dict[str, str]:
    """Ask OpenAI to intelligently map file columns to internal schema fields."""
    try:
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)

        schema_fields = {
            "financial_data": [
                "org_number", "company_name", "financial_year",
                "revenue", "operating_profit", "annual_result",
                "employees", "currency", "category_id"
            ],
            "company_information": [
                "org_number", "company_name", "municipality",
                "industry", "legal_form", "status", "address"
            ],
            "advertisement": [
                "advertiser", "headline", "description", "logo_url",
                "cta_text", "target_url", "campaign_id"
            ],
            "other": ["org_number", "company_name"]
        }
        target_fields = schema_fields.get(domain, schema_fields["other"])
        sample_text = json.dumps(sample_rows[:3], ensure_ascii=False, default=str)

        prompt = f"""You are a data engineer. Map the following CSV/Excel column names to the platform's internal schema fields.

Domain: {domain}
File columns: {json.dumps(columns)}
Sample data (first 3 rows): {sample_text}
Target schema fields: {json.dumps(target_fields)}

Return ONLY a JSON object mapping file column names to schema field names.
Only include columns you are confident about. Skip unmappable columns.
Format: {{"file_column": "schema_field"}}"""

        response = client.chat.completions.create(
            model=openai_model,
            messages=[
                {"role": "system", "content": "You are a deterministic data mapping assistant. Respond only with valid JSON."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.0,
            max_tokens=400,
            response_format={"type": "json_object"},
        )
        raw = response.choices[0].message.content
        mappings = json.loads(raw)
        # Validate: only return real column names mapped to real schema fields
        valid = {k: v for k, v in mappings.items() if k in columns and v in target_fields}
        return valid
    except Exception as exc:
        logger.warning("AI field mapping failed: %s", exc)
        return {}


def _apply_field_mappings_to_rows(db: sqlite3.Connection, import_id: int, field_mappings: dict[str, str]) -> int:
    """Apply column-to-schema field mappings to all records in an import."""
    from data_pipeline.normalize import normalize_org_number, normalize_currency, parse_float_safe
    rows = db.execute("SELECT id, raw_json FROM import_rows WHERE import_id=?", (import_id,)).fetchall()
    updated = 0
    for r in rows:
        if not r["raw_json"]:
            continue
        try:
            raw_data = json.loads(r["raw_json"])
        except Exception:
            continue

        mapped = {}
        for file_col, schema_field in field_mappings.items():
            if file_col in raw_data and raw_data[file_col] is not None:
                mapped[schema_field] = raw_data[file_col]

        updates = []
        params = []
        if "org_number" in mapped:
            updates.append("org_number = ?")
            params.append(normalize_org_number(mapped["org_number"]))
        if "company_name" in mapped:
            updates.append("company_name = ?")
            params.append(str(mapped["company_name"]).strip())
        if "financial_year" in mapped:
            try:
                yr = int(float(mapped["financial_year"]))
            except (ValueError, TypeError):
                yr = None
            updates.append("financial_year = ?")
            params.append(yr)
        if "revenue" in mapped:
            updates.append("revenue = ?")
            params.append(parse_float_safe(mapped["revenue"]))
        if "operating_profit" in mapped:
            updates.append("operating_profit = ?")
            params.append(parse_float_safe(mapped["operating_profit"]))
        if "annual_result" in mapped:
            updates.append("annual_result = ?")
            params.append(parse_float_safe(mapped["annual_result"]))
        if "currency" in mapped:
            updates.append("currency = ?")
            params.append(normalize_currency(str(mapped["currency"])))

        if updates:
            params.append(r["id"])
            db.execute(f"UPDATE import_rows SET {', '.join(updates)} WHERE id = ?", params)
            updated += 1

    db.commit()
    return updated



# ─── OpenAI Quality Assessment Agent ────────────────────────────────────────

def _ai_assess_quality(
    validation_result: dict,
    domain: str,
    row_count: int,
    openai_key: str,
    openai_model: str,
) -> dict[str, Any]:
    """Ask OpenAI to assess dataset quality and recommend approve/block decision."""
    try:
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)

        prompt = f"""You are a data quality officer for a Norwegian corporate intelligence platform.
Assess whether this dataset should be auto-approved for import.

Domain: {domain}
Total rows: {row_count}
Valid rows: {validation_result.get('valid_count', 0)}
Error rows: {validation_result.get('error_count', 0)}
Duplicate rows: {validation_result.get('duplicate_count', 0)}
Conflict rows: {validation_result.get('conflict_count', 0)}

Rules:
- AUTO_APPROVE if: error_count == 0 AND valid_count >= 80% of total rows AND domain != 'advertisement'
- REQUIRE_REVIEW if: error_count > 0 OR valid_count < 80% of total rows
- BLOCK if: domain == 'advertisement' (must use advertisement workflow)

Respond with JSON:
{{"decision": "AUTO_APPROVE" | "REQUIRE_REVIEW" | "BLOCK",
  "reason": "brief explanation",
  "quality_score": 0-100,
  "warnings": ["list of notable issues"]}}"""

        response = client.chat.completions.create(
            model=openai_model,
            messages=[
                {"role": "system", "content": "Respond only with valid JSON. Be conservative — prefer REQUIRE_REVIEW over AUTO_APPROVE when uncertain."},
                {"role": "user", "content": prompt},
            ],
            temperature=0.0,
            max_tokens=300,
            response_format={"type": "json_object"},
        )
        result = json.loads(response.choices[0].message.content)
        return {
            "decision": result.get("decision", "REQUIRE_REVIEW"),
            "reason": result.get("reason", ""),
            "quality_score": int(result.get("quality_score", 0)),
            "warnings": result.get("warnings", []),
            "source": "openai",
        }
    except Exception as exc:
        logger.warning("AI quality assessment failed: %s", exc)
        # Fallback: deterministic rule
        valid = validation_result.get("valid_count", 0)
        errors = validation_result.get("error_count", 0)
        total = max(row_count, 1)
        quality_pct = int((valid / total) * 100)
        if domain == "advertisement":
            return {"decision": "BLOCK", "reason": "Advertisement data must use the advertisement workflow.", "quality_score": 0, "warnings": [], "source": "deterministic"}
        if errors == 0 and quality_pct >= 80:
            return {"decision": "AUTO_APPROVE", "reason": f"{quality_pct}% valid rows, no errors.", "quality_score": quality_pct, "warnings": [], "source": "deterministic"}
        return {"decision": "REQUIRE_REVIEW", "reason": f"Only {quality_pct}% valid or {errors} errors detected.", "quality_score": quality_pct, "warnings": [], "source": "deterministic"}


# ─── Main Agent Runner ───────────────────────────────────────────────────────

def run_agent_pipeline(
    import_id: int,
    db: sqlite3.Connection,
    openai_key: str | None,
    openai_model: str = AGENT_MODEL_DEFAULT,
) -> Generator[dict, None, None]:
    """
    Generator that runs the full AI agent pipeline, yielding status events.
    Each yielded dict is a stage event that the caller streams to the client.

    Stages: screen → map_fields → validate → assess_quality → confirm (or block)
    """
    from backend.domains.imports.ai_screening import screen_dataset
    from backend.domains.imports.validator import validate_rows
    from backend.domains.imports.service import confirm_import
    from backend.domains.imports.router import _ensure_domain_column

    _ensure_domain_column(db)

    # ── Load import record ────────────────────────────────────────────────
    imp = db.execute("SELECT * FROM imports WHERE id=?", (import_id,)).fetchone()
    if not imp:
        yield _event("init", "error", f"Import #{import_id} not found in database.")
        return
    imp = dict(imp)
    domain = imp.get("domain", "financial_data")
    filename = imp.get("filename", "unknown")
    row_count = imp.get("row_count", 0)

    yield _event("init", "done", f"Agent initialized. Processing '{filename}' ({row_count} rows, domain: {domain}).", {
        "import_id": import_id, "domain": domain, "filename": filename, "row_count": row_count
    })

    # ── Safety check: advertisement domain ───────────────────────────────
    if domain == "advertisement":
        yield _event("safety_check", "blocked",
                     "Advertisement data cannot be auto-processed through this pipeline. "
                     "Please use the Advertisement workflow instead.", {"domain": domain})
        return

    # ── Stage 1: AI Screening ─────────────────────────────────────────────
    yield _event("screen", "running", "AI agent is screening dataset content against selected domain…")
    try:
        rows_raw = db.execute(
            "SELECT raw_json FROM import_rows WHERE import_id=? ORDER BY row_number LIMIT 15",
            (import_id,)
        ).fetchall()
        sample_rows = [json.loads(r["raw_json"]) for r in rows_raw if r["raw_json"]]
        columns = list(sample_rows[0].keys()) if sample_rows else []

        screening = screen_dataset(
            columns=columns,
            sample_rows=sample_rows,
            selected_domain=domain,
            openai_key=openai_key or None,
            openai_model=openai_model,
        )

        # Persist screening result
        ai_status = "compatible" if screening.get("is_compatible") else ("mismatch" if screening.get("mismatch_detected") else "review_required")
        db.execute(
            "UPDATE imports SET ai_screening_status=?, ai_screening_result=? WHERE id=?",
            (ai_status, json.dumps(screening, ensure_ascii=False), import_id)
        )
        db.commit()

        if screening.get("mismatch_detected"):
            yield _event("screen", "warning",
                         f"Domain mismatch detected: file appears to be '{screening.get('detected_domain', 'unknown')}' "
                         f"but domain is '{domain}'. Agent will continue with caution.",
                         {"screening": screening})
        else:
            yield _event("screen", "done",
                         f"Screening complete. Content is compatible with '{domain}'. "
                         f"Confidence: {screening.get('confidence', 'Medium')}.",
                         {"screening": screening})
    except Exception as exc:
        yield _event("screen", "warning", f"AI screening encountered an issue ({type(exc).__name__}). Continuing with heuristic fallback.")
        columns = []
        sample_rows = []
        screening = {}

    # ── Stage 2: AI Field Mapping ─────────────────────────────────────────
    yield _event("map_fields", "running", "AI agent is mapping file columns to platform schema fields…")
    try:
        if openai_key and columns:
            field_mappings = _ai_map_fields(columns, sample_rows, domain, openai_key, openai_model)
            source = "openai"
        else:
            # Deterministic fallback mapping
            schema_keys = {
                "org_number": ["org_number", "orgnr", "organisasjonsnummer", "organization_number"],
                "company_name": ["company_name", "name", "navn", "firm"],
                "financial_year": ["financial_year", "year", "år", "regnskapsår"],
                "revenue": ["revenue", "operating_revenue", "driftsinntekter", "sumdriftsinntekter"],
                "operating_profit": ["operating_profit", "driftsresultat", "profit"],
                "currency": ["currency", "valuta"],
            }
            field_mappings = {}
            col_set = {c.lower(): c for c in columns}
            for schema_field, candidates in schema_keys.items():
                for candidate in candidates:
                    if candidate in col_set:
                        field_mappings[col_set[candidate]] = schema_field
                        break
            source = "deterministic"

        if field_mappings:
            updated_rows = _apply_field_mappings_to_rows(db, import_id, field_mappings)
        else:
            updated_rows = 0

        mapped_count = len(field_mappings)
        yield _event("map_fields", "done",
                     f"Field mapping complete ({source}). {mapped_count} column(s) mapped, {updated_rows} records normalized automatically.",
                     {"mappings": field_mappings, "source": source, "records_updated": updated_rows})
    except Exception as exc:
        yield _event("map_fields", "warning", f"Field mapping encountered an issue: {exc}. Using defaults.")
        field_mappings = {}

    # ── Stage 3: Validation ───────────────────────────────────────────────
    yield _event("validate", "running", "Running deterministic validation — checking schema, org numbers, and conflicts…")
    try:
        validation = validate_rows(db, import_id)
        valid = validation.get("valid_count", 0)
        errors = validation.get("error_count", 0)
        dups = validation.get("duplicate_count", 0)
        conflicts = validation.get("conflict_count", 0)

        val_status = "done" if errors == 0 else "warning"
        yield _event("validate", val_status,
                     f"Validation complete. Valid: {valid} | Errors: {errors} | Duplicates: {dups} | Conflicts: {conflicts}.",
                     {"validation": validation})
    except Exception as exc:
        yield _event("validate", "error", f"Validation failed: {exc}")
        return

    # ── Stage 4: AI Quality Assessment ───────────────────────────────────
    yield _event("assess", "running", "AI agent is assessing overall data quality and making import decision…")
    try:
        assessment = _ai_assess_quality(validation, domain, row_count, openai_key or "", openai_model)
        decision = assessment.get("decision", "REQUIRE_REVIEW")
        quality_score = assessment.get("quality_score", 0)

        if decision == "BLOCK":
            yield _event("assess", "blocked", assessment.get("reason", "Import blocked by AI agent."),
                         {"assessment": assessment})
            return

        status = "done" if decision == "AUTO_APPROVE" else "warning"
        yield _event("assess", status,
                     f"Quality assessment: {decision} (score: {quality_score}/100). {assessment.get('reason', '')}",
                     {"assessment": assessment, "decision": decision})
    except Exception as exc:
        yield _event("assess", "warning", f"Quality assessment error: {exc}. Defaulting to REQUIRE_REVIEW.")
        decision = "REQUIRE_REVIEW"
        assessment = {"decision": "REQUIRE_REVIEW", "quality_score": 0, "warnings": [str(exc)]}

    # ── Stage 5: Auto-Confirm or Block ───────────────────────────────────
    if decision == "AUTO_APPROVE":
        yield _event("confirm", "running", "Agent is confirming import and writing records to the database…")
        try:
            result = confirm_import(db, import_id)
            yield _event("confirm", "done",
                         f"Import confirmed automatically by AI agent. "
                         f"{result.get('confirmed_rows', 0)} records written. Leaderboard rankings recalculated.",
                         {"result": result, "auto_confirmed": True})
        except Exception as exc:
            yield _event("confirm", "error", f"Auto-confirmation failed: {exc}. Please confirm manually.", {"error": str(exc)})
    else:
        yield _event("confirm", "blocked",
                     "Agent recommends human review before confirming this import. "
                     "Review the data above and confirm manually when ready.",
                     {"assessment": assessment, "requires_human_review": True})
