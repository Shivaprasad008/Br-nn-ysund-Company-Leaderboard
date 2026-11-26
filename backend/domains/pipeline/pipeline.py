"""
Delegation shim — do not modify.
This file previously contained a duplicate of data_pipeline/pipeline.py.
Use the authoritative module instead:

    from data_pipeline.pipeline import run_pipeline

Entry point (from project root):
    python data_pipeline/pipeline.py --mode standard
    python -m data_pipeline.pipeline --mode standard
"""
from data_pipeline.pipeline import run_pipeline, MARQUEE_ORGS, CATEGORY_NACE_SEEDS

__all__ = ["run_pipeline", "MARQUEE_ORGS", "CATEGORY_NACE_SEEDS"]
