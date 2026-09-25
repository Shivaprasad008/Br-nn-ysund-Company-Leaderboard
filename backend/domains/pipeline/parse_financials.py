"""
Financial report parser for Brønnøysundregistrene Regnskapsregisteret responses.
Extracts revenue, operating profit, net profit, financial year, and reporting metadata.
"""
from typing import List, Dict, Any, Optional
from datetime import datetime
from .normalize import normalize_currency, parse_float_safe


def extract_year_from_date(date_str: Optional[str]) -> Optional[int]:
    """Extracts integer year from a YYYY-MM-DD string."""
    if not date_str:
        return None
    try:
        return int(str(date_str).strip()[:4])
    except (ValueError, IndexError):
        return None


def parse_single_record(item: Dict[str, Any]) -> Dict[str, Any]:
    """
    Parses a single annual account object from Regnskapsregisteret.
    """
    rec_id = item.get("id")
    account_type = item.get("regnskapstype", "SELSKAP")
    currency = normalize_currency(item.get("valuta"))

    periode = item.get("regnskapsperiode") or {}
    fra_dato = periode.get("fraDato")
    til_dato = periode.get("tilDato")
    year = extract_year_from_date(til_dato)

    resultat = item.get("resultatregnskapResultat") or {}
    driftsresultat_block = resultat.get("driftsresultat") or {}
    driftsinntekter_block = driftsresultat_block.get("driftsinntekter") or {}

    sum_driftsinntekter = parse_float_safe(driftsinntekter_block.get("sumDriftsinntekter"))
    salgsinntekter = parse_float_safe(driftsinntekter_block.get("salgsinntekter"))
    annen_driftsinntekt = parse_float_safe(driftsinntekter_block.get("annenDriftsinntekt"))

    # Primary revenue extraction logic
    revenue = None
    field_used = None

    if sum_driftsinntekter is not None and sum_driftsinntekter > 0:
        revenue = sum_driftsinntekter
        field_used = "sumDriftsinntekter"
    elif salgsinntekter is not None and salgsinntekter > 0:
        revenue = salgsinntekter
        field_used = "salgsinntekter"
    elif sum_driftsinntekter is not None:
        # Zero or negative reported
        revenue = sum_driftsinntekter
        field_used = "sumDriftsinntekter"
    elif salgsinntekter is not None:
        revenue = salgsinntekter
        field_used = "salgsinntekter"
    elif annen_driftsinntekt is not None:
        revenue = annen_driftsinntekt
        field_used = "annenDriftsinntekt"

    operating_profit = parse_float_safe(driftsresultat_block.get("driftsresultat"))
    ord_result_pretax = parse_float_safe(resultat.get("ordinartResultatForSkattekostnad"))
    annual_result = parse_float_safe(resultat.get("aarsresultat"))

    return {
        "source_reference_id": str(rec_id) if rec_id else None,
        "account_type": account_type,
        "currency": currency,
        "financial_year": year,
        "period_start": fra_dato,
        "period_end": til_dato,
        "revenue": revenue,
        "revenue_field_used": field_used,
        "operating_profit": operating_profit,
        "ordinary_result_before_tax": ord_result_pretax,
        "annual_result": annual_result,
        "raw_record": item
    }


def parse_all_financial_records(api_response_data: Any) -> List[Dict[str, Any]]:
    """
    Parses full array response from GET /regnskapsregisteret/regnskap/{orgNummer}.
    Returns list of parsed records sorted chronologically by financial year (newest first).
    """
    if not isinstance(api_response_data, list):
        return []

    parsed_list = []
    for item in api_response_data:
        if isinstance(item, dict):
            parsed = parse_single_record(item)
            if parsed.get("financial_year"):
                parsed_list.append(parsed)

    # Sort descending by period_end then financial_year
    parsed_list.sort(key=lambda r: (r.get("period_end") or "", r.get("financial_year") or 0), reverse=True)
    return parsed_list


def select_latest_reliable_record(records: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    """
    Selects the most reliable, latest annual financial report for leaderboard ranking.
    Prioritizes:
      1. SELSKAP (company level) over KONSERN (group level) to avoid double counting across entities.
      2. Valid revenue (> 0).
      3. Most recent financial year.
    """
    if not records:
        return None

    # Group by financial year
    by_year: Dict[int, List[Dict[str, Any]]] = {}
    for r in records:
        yr = r.get("financial_year")
        if yr:
            by_year.setdefault(yr, []).append(r)

    # Walk descending through years
    sorted_years = sorted(by_year.keys(), reverse=True)
    for yr in sorted_years:
        candidates = by_year[yr]
        # Prefer SELSKAP with positive revenue
        selskap_with_rev = [c for c in candidates if c.get("account_type") == "SELSKAP" and c.get("revenue") is not None]
        if selskap_with_rev:
            return selskap_with_rev[0]

        # Any with positive revenue
        any_with_rev = [c for c in candidates if c.get("revenue") is not None]
        if any_with_rev:
            return any_with_rev[0]

        # Fallback to any record for that year
        if candidates:
            return candidates[0]

    return records[0] if records else None
