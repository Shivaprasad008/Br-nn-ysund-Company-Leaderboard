"""Domain-aware AI screening service for uploaded datasets.

AI is used ONLY as an assistive classification layer:
- It classifies uploaded content against the user-selected domain
- It flags likely mismatches
- It suggests field mappings
- It detects anomalies

AI does NOT approve, publish, or modify official data.
All final decisions belong to deterministic validation + the user.
"""
from __future__ import annotations

import json
import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)

# Supported upload domains
SUPPORTED_DOMAINS = [
    "company_information",
    "financial_data",
    "advertisement",
    "other",
]

# Domain-specific expected fields for AI classification
DOMAIN_FIELD_SIGNATURES = {
    "company_information": [
        "organisation_number", "org_number", "orgnr", "company_name", "navn",
        "legal_form", "organisasjonsform", "status", "address", "adresse",
        "municipality", "kommune", "industry", "naeringskode", "registered"
    ],
    "financial_data": [
        "revenue", "operating_revenue", "driftsinntekter", "operating_profit",
        "driftsresultat", "profit", "assets", "equity", "liabilities",
        "employees", "financial_year", "regnskapsaar", "currency", "revenue"
    ],
    "advertisement": [
        "advertiser", "headline", "description", "logo", "cta", "url",
        "sponsor", "promotion", "ad", "campaign", "banner", "click", "target"
    ],
}


def _detect_domain_from_columns(columns: list[str]) -> dict[str, Any]:
    """
    Deterministically classify likely domain from column names.
    Returns scores for each domain and the best match.
    """
    col_set = {c.lower().strip().replace(" ", "_").replace("-", "_") for c in columns}
    scores: dict[str, int] = {}

    for domain, sigs in DOMAIN_FIELD_SIGNATURES.items():
        score = sum(1 for sig in sigs if any(sig in col for col in col_set))
        scores[domain] = score

    best_domain = max(scores, key=lambda d: scores[d])
    best_score = scores[best_domain]
    total_possible = len(DOMAIN_FIELD_SIGNATURES.get(best_domain, []))
    confidence_pct = round((best_score / max(total_possible, 1)) * 100)

    if confidence_pct >= 60:
        confidence_label = "High"
    elif confidence_pct >= 30:
        confidence_label = "Medium"
    else:
        confidence_label = "Low"

    return {
        "detected_domain": best_domain,
        "confidence_pct": confidence_pct,
        "confidence_label": confidence_label,
        "domain_scores": scores,
    }


def _ai_screen_with_openai(
    columns: list[str],
    sample_rows: list[dict],
    selected_domain: str,
    openai_key: str,
    openai_model: str,
) -> dict[str, Any]:
    """Uses OpenAI to screen dataset content against the selected domain."""
    try:
        from openai import OpenAI
        client = OpenAI(api_key=openai_key)

        sample_text = json.dumps(sample_rows[:5], ensure_ascii=False, default=str)
        columns_text = ", ".join(columns[:30])

        system_prompt = (
            "You are a deterministic data classification assistant for a Norwegian corporate intelligence platform. "
            "Your ONLY task is to analyze uploaded dataset metadata and determine whether it matches the user-selected domain. "
            "You do NOT approve data. You do NOT modify records. You ONLY classify and screen. "
            "Respond in valid JSON only."
        )

        user_prompt = f"""Analyze this dataset upload:

Selected Domain: {selected_domain}
Column Names: {columns_text}
Sample Data (first rows): {sample_text}

Supported domains: company_information, financial_data, advertisement, other

Respond with valid JSON in this exact format:
{{
  "detected_domain": "<most likely domain from the supported list>",
  "confidence": "<High|Medium|Low>",
  "is_compatible": <true|false>,
  "mismatch_detected": <true|false>,
  "summary": "<1-2 sentence summary of what the dataset appears to contain>",
  "anomalies": ["<list any notable issues, missing fields, or concerns>"],
  "suggested_field_mappings": {{"<column_name>": "<suggested_internal_field>"}},
  "ai_recommendation": "<brief recommendation for the user>"
}}"""

        response = client.chat.completions.create(
            model=openai_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
            max_tokens=800,
            response_format={"type": "json_object"},
        )

        raw = response.choices[0].message.content
        result = json.loads(raw)

        # Sanitize: ensure required keys exist
        return {
            "detected_domain": result.get("detected_domain", "other"),
            "confidence": result.get("confidence", "Low"),
            "is_compatible": bool(result.get("is_compatible", False)),
            "mismatch_detected": bool(result.get("mismatch_detected", True)),
            "summary": result.get("summary", ""),
            "anomalies": result.get("anomalies", []),
            "suggested_field_mappings": result.get("suggested_field_mappings", {}),
            "ai_recommendation": result.get("ai_recommendation", ""),
            "source": "openai",
        }

    except Exception as exc:
        logger.warning("AI screening via OpenAI failed: %s", type(exc).__name__)
        return None


def screen_dataset(
    columns: list[str],
    sample_rows: list[dict],
    selected_domain: str,
    openai_key: Optional[str] = None,
    openai_model: str = "gpt-4o-mini",
) -> dict[str, Any]:
    """
    Main AI screening entry point.

    Tries OpenAI first (if key available), falls back to deterministic heuristics.
    Never makes final decisions — returns classification and flags for user review.

    Returns a structured screening result dict.
    """
    if not columns:
        return {
            "selected_domain": selected_domain,
            "detected_domain": "unknown",
            "confidence": "Low",
            "is_compatible": False,
            "mismatch_detected": True,
            "summary": "No columns detected in the uploaded file.",
            "anomalies": ["Empty dataset or unrecognized format"],
            "suggested_field_mappings": {},
            "ai_recommendation": "Please ensure the file contains properly structured tabular data.",
            "source": "deterministic",
            "status": "incompatible",
        }

    # Try AI screening
    ai_result = None
    if openai_key:
        ai_result = _ai_screen_with_openai(columns, sample_rows, selected_domain, openai_key, openai_model)

    # Fallback: deterministic heuristic
    if not ai_result:
        det = _detect_domain_from_columns(columns)
        detected = det["detected_domain"]
        is_compatible = (detected == selected_domain) or (selected_domain == "other")
        mismatch = not is_compatible

        ai_result = {
            "detected_domain": detected,
            "confidence": det["confidence_label"],
            "is_compatible": is_compatible,
            "mismatch_detected": mismatch,
            "summary": (
                f"Dataset appears to contain {detected.replace('_', ' ')} data based on column name analysis."
            ),
            "anomalies": [],
            "suggested_field_mappings": {},
            "ai_recommendation": (
                "Domain is compatible. Proceed to validation." if is_compatible
                else f"Domain mismatch detected. You selected '{selected_domain}' but the data appears to be '{detected}'. Please review."
            ),
            "source": "deterministic",
        }

    # Normalize status
    if ai_result.get("mismatch_detected"):
        status = "mismatch"
    elif ai_result.get("is_compatible"):
        status = "compatible"
    else:
        status = "review_required"

    return {
        "selected_domain": selected_domain,
        "detected_domain": ai_result.get("detected_domain", "other"),
        "confidence": ai_result.get("confidence", "Low"),
        "is_compatible": ai_result.get("is_compatible", False),
        "mismatch_detected": ai_result.get("mismatch_detected", True),
        "summary": ai_result.get("summary", ""),
        "anomalies": ai_result.get("anomalies", []),
        "suggested_field_mappings": ai_result.get("suggested_field_mappings", {}),
        "ai_recommendation": ai_result.get("ai_recommendation", ""),
        "source": ai_result.get("source", "deterministic"),
        "status": status,
        # IMPORTANT: AI is advisory only. Final decisions rest with the user.
        "disclaimer": "AI classification is advisory only. AI does not approve, publish, or modify official records.",
    }
