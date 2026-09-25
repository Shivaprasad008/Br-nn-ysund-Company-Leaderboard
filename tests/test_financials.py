"""
Unit tests for financial parser and latest record selector.
"""
from data_pipeline.parse_financials import (
    extract_year_from_date,
    parse_single_record,
    parse_all_financial_records,
    select_latest_reliable_record
)


def test_extract_year_from_date():
    assert extract_year_from_date("2024-12-31") == 2024
    assert extract_year_from_date("2023-06-30") == 2023
    assert extract_year_from_date(None) is None
    assert extract_year_from_date("") is None


def test_parse_single_record():
    mock_item = {
        "id": 998877,
        "regnskapstype": "SELSKAP",
        "valuta": "NOK",
        "regnskapsperiode": {
            "fraDato": "2024-01-01",
            "tilDato": "2024-12-31"
        },
        "resultatregnskapResultat": {
            "driftsresultat": {
                "driftsinntekter": {
                    "sumDriftsinntekter": 125000000.0,
                    "salgsinntekter": None
                },
                "driftsresultat": 18500000.0
            },
            "ordinartResultatForSkattekostnad": 17900000.0,
            "aarsresultat": 14000000.0
        }
    }
    res = parse_single_record(mock_item)
    assert res["financial_year"] == 2024
    assert res["revenue"] == 125000000.0
    assert res["revenue_field_used"] == "sumDriftsinntekter"
    assert res["operating_profit"] == 18500000.0
    assert res["currency"] == "NOK"
    assert res["account_type"] == "SELSKAP"


def test_parse_single_record_salgsinntekter_fallback():
    mock_item = {
        "id": 112233,
        "regnskapstype": "SELSKAP",
        "valuta": "NOK",
        "regnskapsperiode": {
            "fraDato": "2023-01-01",
            "tilDato": "2023-12-31"
        },
        "resultatregnskapResultat": {
            "driftsresultat": {
                "driftsinntekter": {
                    "sumDriftsinntekter": None,
                    "salgsinntekter": 42000000.0
                },
                "driftsresultat": 4500000.0
            }
        }
    }
    res = parse_single_record(mock_item)
    assert res["financial_year"] == 2023
    assert res["revenue"] == 42000000.0
    assert res["revenue_field_used"] == "salgsinntekter"


def test_select_latest_reliable_record():
    records = [
        {
            "financial_year": 2023,
            "account_type": "SELSKAP",
            "revenue": 10000000.0,
            "period_end": "2023-12-31"
        },
        {
            "financial_year": 2024,
            "account_type": "SELSKAP",
            "revenue": 12000000.0,
            "period_end": "2024-12-31"
        },
        {
            "financial_year": 2024,
            "account_type": "KONSERN",
            "revenue": 50000000.0,
            "period_end": "2024-12-31"
        }
    ]
    latest = select_latest_reliable_record(records)
    # Should pick 2024 SELSKAP
    assert latest["financial_year"] == 2024
    assert latest["account_type"] == "SELSKAP"
    assert latest["revenue"] == 12000000.0
