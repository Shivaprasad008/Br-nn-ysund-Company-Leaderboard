"""
Delegation shim — do not modify.
This file previously contained a stale duplicate of data_pipeline/rank.py
with an older get_leaderboard() implementation that had a SQL parameter
mismatch bug in the CTE path.

Use the authoritative, fixed module:

    from data_pipeline.rank import get_leaderboard, get_company_profile
"""
from data_pipeline.rank import get_leaderboard, get_company_profile

__all__ = ["get_leaderboard", "get_company_profile"]
