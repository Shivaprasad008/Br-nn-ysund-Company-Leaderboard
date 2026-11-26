import sqlite3

conn = sqlite3.connect("norway_leaderboard.db")
conn.row_factory = sqlite3.Row
cur = conn.cursor()

targets = [
    ("923609016", "Equinor ASA"),
    ("910245089", "A/S Norske Shell"),
    ("984661185", "Posten Bring AS"),
    ("990888213", "Telenor ASA"),
    ("984851006", "DNB Bank ASA"),
    ("989795848", "Aker BP ASA")
]

for org, name in targets:
    comp = cur.execute("SELECT * FROM companies WHERE org_number=?", (org,)).fetchone()
    if not comp:
        print(f"MISSING COMPANY in db: {name} ({org})")
    else:
        records = cur.execute(
            "SELECT financial_year, account_type, revenue, operating_profit, currency FROM financial_records WHERE org_number=? ORDER BY financial_year ASC",
            (org,)
        ).fetchall()
        print(f"Found {name} ({org}): {len(records)} records")
        for r in records:
            print(f"   FY {r['financial_year']} [{r['account_type']}]: Rev={r['revenue']}, OpProf={r['operating_profit']}, Curr={r['currency']}")
