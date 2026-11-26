"""Delegation shim — authoritative source: data_pipeline/normalize.py"""
from data_pipeline.normalize import (
    normalize_org_number, normalize_search_text, normalize_currency,
    clean_company_name, parse_float_safe, format_nok_display
)

__all__ = [
    "normalize_org_number", "normalize_search_text", "normalize_currency",
    "clean_company_name", "parse_float_safe", "format_nok_display"
]
