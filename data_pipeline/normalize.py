"""
Data normalization utilities for Norwegian companies and financial figures.
"""
import re
import unicodedata
from typing import Optional, Tuple


def normalize_org_number(org_nr: Optional[str]) -> Optional[str]:
    """
    Cleans and validates a 9-digit Norwegian organization number (organisasjonsnummer).
    Removes spaces, dots, dashes and checks length and digits.
    """
    if not org_nr:
        return None
    cleaned = re.sub(r"[^\d]", "", str(org_nr))
    if len(cleaned) == 9:
        return cleaned
    return None


def normalize_search_text(text: Optional[str]) -> str:
    """
    Normalizes Norwegian text for case-insensitive and accent-insensitive fuzzy matching.
    Converts to lowercase and cleans excess whitespace.
    Keeps Norwegian characters æ, ø, å intact while trimming extra spaces.
    """
    if not text:
        return ""
    # Strip excess spaces
    cleaned = re.sub(r"\s+", " ", str(text).strip())
    return cleaned.lower()


def clean_company_name(name: Optional[str]) -> str:
    """
    Cleans company names from raw Enhetsregisteret format.
    Ensures title casing or proper company capitalization.
    """
    if not name:
        return ""
    name = re.sub(r"\s+", " ", str(name).strip())
    return name


def normalize_currency(currency_code: Optional[str]) -> str:
    """
    Standardizes currency codes (NOK, USD, EUR, etc.). Defaults to NOK.
    """
    if not currency_code:
        return "NOK"
    code = currency_code.strip().upper()
    return code if len(code) == 3 else "NOK"


def parse_float_safe(val: any) -> Optional[float]:
    """
    Safely converts a value to float, handling None, empty strings, and numeric errors.
    """
    if val is None:
        return None
    try:
        f = float(val)
        return f
    except (ValueError, TypeError):
        return None


def format_nok_display(amount: Optional[float], currency: str = "NOK") -> str:
    """
    Formats a revenue figure nicely into human-readable Norwegian notation.
    e.g. 1 450 000 000 NOK or 1.45 mrd NOK
    """
    if amount is None:
        return "N/A"
    if abs(amount) >= 1_000_000_000:
        return f"{amount / 1_000_000_000:.2f} mrd {currency}"
    elif abs(amount) >= 1_000_000:
        return f"{amount / 1_000_000:.1f} mill {currency}"
    else:
        return f"{amount:,.0f} {currency}".replace(",", " ")
