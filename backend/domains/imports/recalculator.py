"""Ranking recalculation service triggered upon dataset confirmation."""
from __future__ import annotations

import sqlite3


def recalculate_rankings(conn: sqlite3.Connection, import_id: int) -> None:
    """Computes national and sector dense ranks partitioned by reporting year."""
    conn.execute("DELETE FROM ranking_history WHERE import_id = ?", (import_id,))
    rows = conn.execute("""
        SELECT f.org_number, f.financial_year, f.revenue, c.category_id,
               DENSE_RANK() OVER (PARTITION BY f.financial_year ORDER BY f.revenue DESC) AS national_rank,
               DENSE_RANK() OVER (PARTITION BY f.financial_year, c.category_id ORDER BY f.revenue DESC) AS category_rank
        FROM financial_records f JOIN companies c ON c.org_number=f.org_number
        WHERE f.revenue IS NOT NULL AND f.revenue > 0
    """).fetchall()
    conn.executemany(
        "INSERT INTO ranking_history(org_number, import_id, financial_year, revenue, rank_overall, rank_category) VALUES (?,?,?,?,?,?)",
        [(r["org_number"], import_id, r["financial_year"], r["revenue"], r["national_rank"], r["category_rank"]) for r in rows],
    )
