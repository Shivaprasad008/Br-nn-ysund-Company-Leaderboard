"""Delegation shim — authoritative source: data_pipeline/parse_financials.py"""
from data_pipeline.parse_financials import (
    parse_financial_records, extract_year_from_date, select_latest_reliable_record
)

__all__ = ["parse_financial_records", "extract_year_from_date", "select_latest_reliable_record"]
