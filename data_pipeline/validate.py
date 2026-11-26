"""
Validation and data quality framework for company metadata and financial records.
Classifies extraction status into: valid, missing, uncertain, error.
"""
from datetime import datetime
from typing import Dict, Any, Optional, Tuple, List
from .normalize import normalize_org_number, parse_float_safe


def validate_company_metadata(company_raw: Dict[str, Any]) -> Tuple[bool, List[str]]:
    """
    Validates company metadata retrieved from Enhetsregisteret.
    Returns (is_valid, list_of_issues).
    """
    issues = []
    org_nr = normalize_org_number(company_raw.get("organisasjonsnummer"))
    if not org_nr:
        issues.append("Invalid or missing organization number")

    name = company_raw.get("navn")
    if not name or not str(name).strip():
        issues.append("Missing company name")

    if company_raw.get("konkurs", False):
        issues.append("Company is marked bankrupt (konkurs)")

    if company_raw.get("underAvvikling", False):
        issues.append("Company is in liquidation (under avvikling)")

    return len(issues) == 0, issues


def validate_financial_record(
    financial_data: Optional[Dict[str, Any]],
    has_records: bool = True
) -> Dict[str, Any]:
    """
    Validates a parsed financial record.
    Returns a dict with:
      - status: 'valid' | 'missing' | 'uncertain' | 'error'
      - reason: string explanation if not valid
      - quality_flags: list of string flags
    """
    if not has_records or financial_data is None:
        return {
            "status": "missing",
            "reason": "No financial accounts filed or available in Regnskapsregisteret.",
            "quality_flags": ["NO_ACCOUNTS_FILED"]
        }

    revenue = financial_data.get("revenue")
    if revenue is None:
        return {
            "status": "missing",
            "reason": "Financial account found, but no operating revenue or sales revenue reported.",
            "quality_flags": ["MISSING_REVENUE_FIELD"]
        }

    flags = []
    reasons = []

    # Check negative revenue
    if revenue < 0:
        flags.append("NEGATIVE_REVENUE")
        reasons.append(f"Reported revenue is negative ({revenue}).")

    # Check currency
    currency = financial_data.get("currency", "NOK")
    if currency != "NOK":
        flags.append(f"FOREIGN_CURRENCY_{currency}")
        reasons.append(f"Financial record reported in foreign currency ({currency}).")

    # Check period length
    period_start = financial_data.get("period_start")
    period_end = financial_data.get("period_end")
    if period_start and period_end:
        try:
            d_start = datetime.strptime(period_start, "%Y-%m-%d")
            d_end = datetime.strptime(period_end, "%Y-%m-%d")
            duration_days = (d_end - d_start).days
            # Standard fiscal year is around 350 to 375 days
            if duration_days < 330:
                flags.append("SHORT_ACCOUNTING_PERIOD")
                reasons.append(f"Short accounting period ({duration_days} days).")
            elif duration_days > 380:
                flags.append("LONG_ACCOUNTING_PERIOD")
                reasons.append(f"Extended accounting period ({duration_days} days).")
        except Exception:
            flags.append("UNPARSEABLE_DATES")

    # Determine canonical validation status (verified, pending_verification, missing, invalid, incomparable, extraction_error, superseded)
    is_incomparable = financial_data.get("is_financial_institution", False) or financial_data.get("incomparable", False)
    if is_incomparable:
        return {
            "status": "error",
            "validation_status": "incomparable",
            "reason": "Financial institution reporting under statutory banking regulations. Metric is incomparable with standard commercial operating revenue.",
            "quality_flags": ["INCOMPARABLE_METRIC", "FINANCIAL_INSTITUTION"]
        }

    if revenue < 0:
        return {
            "status": "error",
            "validation_status": "invalid",
            "reason": "; ".join(reasons),
            "quality_flags": flags
        }

    # Determine final extraction status
    if len(reasons) > 0:
        return {
            "status": "uncertain",
            "validation_status": "verified" if currency in ("USD", "EUR") else "pending_verification",
            "reason": "; ".join(reasons),
            "quality_flags": flags
        }

    return {
        "status": "valid",
        "validation_status": "verified",
        "reason": None,
        "quality_flags": ["VERIFIED_ANNUAL_REPORT"]
    }


VALIDATION_STATUSES = {
    "verified": "Record verified, comparable, and eligible for canonical ranking.",
    "pending_verification": "Ingested record pending statutory verification.",
    "missing": "No annual financial report or operating turnover filed in official registry.",
    "invalid": "Report contains malformed or unverified values (e.g. negative sales).",
    "incomparable": "Special statutory reporting structure (e.g. banks/insurance) incomparable with operating revenue.",
    "extraction_error": "Syntax or parsing error during automated accounting report extraction.",
    "superseded": "Prior statutory report has been replaced by an official re-filing or correction.",
}
