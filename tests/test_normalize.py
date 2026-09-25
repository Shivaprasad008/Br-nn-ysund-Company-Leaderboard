"""
Unit tests for data normalization utilities.
"""
from data_pipeline.normalize import (
    normalize_org_number,
    normalize_search_text,
    clean_company_name,
    normalize_currency,
    parse_float_safe,
    format_nok_display
)


def test_normalize_org_number_valid():
    assert normalize_org_number("923 609 016") == "923609016"
    assert normalize_org_number("923-609-016") == "923609016"
    assert normalize_org_number("923609016") == "923609016"


def test_normalize_org_number_invalid():
    assert normalize_org_number("12345") is None
    assert normalize_org_number("") is None
    assert normalize_org_number(None) is None
    assert normalize_org_number("abc-def-ghi") is None


def test_normalize_search_text():
    assert normalize_search_text("  EQUINOR   ASA  ") == "equinor asa"
    assert normalize_search_text("Tromsø By") == "tromsø by"
    assert normalize_search_text(None) == ""


def test_clean_company_name():
    assert clean_company_name("  DNB BANK   ASA  ") == "DNB BANK ASA"
    assert clean_company_name(None) == ""


def test_normalize_currency():
    assert normalize_currency("nok") == "NOK"
    assert normalize_currency("USD") == "USD"
    assert normalize_currency(None) == "NOK"
    assert normalize_currency("INVALID") == "NOK"


def test_parse_float_safe():
    assert parse_float_safe("123.45") == 123.45
    assert parse_float_safe(100) == 100.0
    assert parse_float_safe(None) is None
    assert parse_float_safe("not-a-number") is None


def test_format_nok_display():
    assert "mrd NOK" in format_nok_display(12_500_000_000)
    assert "mill NOK" in format_nok_display(45_000_000)
    assert "NOK" in format_nok_display(500_000)
    assert format_nok_display(None) == "N/A"
