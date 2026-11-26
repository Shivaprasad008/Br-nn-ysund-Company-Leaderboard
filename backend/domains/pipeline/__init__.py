"""
backend.domains.pipeline — thin delegation shim.

This package does NOT duplicate the data_pipeline source code.
All pipeline logic lives in the authoritative data_pipeline/ package at the
project root.  Import from there directly, or use this shim for convenience.

Entry point (from project root):
    python data_pipeline/pipeline.py --mode standard
    python -m data_pipeline.pipeline --mode standard
"""
from data_pipeline.pipeline import run_pipeline, MARQUEE_ORGS, CATEGORY_NACE_SEEDS
from data_pipeline.database import init_db, get_connection, DEFAULT_DB_PATH
from data_pipeline.rank import get_leaderboard, get_company_profile
from data_pipeline.classify import CategoryClassifier
from data_pipeline.fetch_companies import EnhetsregisteretFetcher
from data_pipeline.fetch_financials import RegnskapsregisteretFetcher
from data_pipeline.normalize import normalize_org_number
from data_pipeline.validate import validate_company_metadata, validate_financial_record

__all__ = [
    "run_pipeline",
    "MARQUEE_ORGS",
    "CATEGORY_NACE_SEEDS",
    "init_db",
    "get_connection",
    "DEFAULT_DB_PATH",
    "get_leaderboard",
    "get_company_profile",
    "CategoryClassifier",
    "EnhetsregisteretFetcher",
    "RegnskapsregisteretFetcher",
    "normalize_org_number",
    "validate_company_metadata",
    "validate_financial_record",
]
