"""
Unit tests for company and financial validation logic.
"""
from data_pipeline.validate import validate_company_metadata, validate_financial_record


def test_validate_company_metadata_valid():
    comp = {
        "organisasjonsnummer": "923609016",
        "navn": "EQUINOR ASA",
        "konkurs": False,
        "underAvvikling": False
    }
    is_valid, issues = validate_company_metadata(comp)
    assert is_valid is True
    assert len(issues) == 0


def test_validate_company_metadata_invalid():
    comp = {
        "organisasjonsnummer": "123",
        "navn": "",
        "konkurs": True,
        "underAvvikling": False
    }
    is_valid, issues = validate_company_metadata(comp)
    assert is_valid is False
    assert len(issues) >= 2


def test_validate_financial_record_valid():
    fin = {
        "financial_year": 2024,
        "period_start": "2024-01-01",
        "period_end": "2024-12-31",
        "revenue": 50000000.0,
        "currency": "NOK"
    }
    res = validate_financial_record(fin, has_records=True)
    assert res["status"] == "valid"
    assert res["reason"] is None


def test_validate_financial_record_missing():
    res = validate_financial_record(None, has_records=False)
    assert res["status"] == "missing"

    res_no_rev = validate_financial_record({"revenue": None}, has_records=True)
    assert res_no_rev["status"] == "missing"


def test_validate_financial_record_uncertain_foreign_currency():
    fin = {
        "financial_year": 2024,
        "period_start": "2024-01-01",
        "period_end": "2024-12-31",
        "revenue": 10000000.0,
        "currency": "USD"
    }
    res = validate_financial_record(fin, has_records=True)
    assert res["status"] == "uncertain"
    assert "foreign currency" in res["reason"].lower()


def test_validate_financial_record_uncertain_short_period():
    fin = {
        "financial_year": 2024,
        "period_start": "2024-01-01",
        "period_end": "2024-06-30",
        "revenue": 10000000.0,
        "currency": "NOK"
    }
    res = validate_financial_record(fin, has_records=True)
    assert res["status"] == "uncertain"
    assert "short accounting period" in res["reason"].lower()
