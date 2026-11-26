"""Delegation shim — authoritative source: data_pipeline/validate.py"""
from data_pipeline.validate import validate_company_metadata, validate_financial_record

__all__ = ["validate_company_metadata", "validate_financial_record"]
