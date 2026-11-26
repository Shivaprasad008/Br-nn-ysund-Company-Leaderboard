import sqlite3
import json

conn = sqlite3.connect("norway_leaderboard.db")
conn.row_factory = sqlite3.Row
cur = conn.cursor()

total_comp = cur.execute("SELECT count(*) FROM companies").fetchone()[0]
print(f"Total companies: {total_comp}")

# Check how many companies have financial records and for how many years
cur.execute("""
    SELECT c.org_number, c.name, COUNT(DISTINCT f.financial_year) as year_count,
           GROUP_CONCAT(DISTINCT f.financial_year) as years
    FROM companies c
    LEFT JOIN financial_records f ON c.org_number = f.org_number AND f.financial_year > 0
    GROUP BY c.org_number
    ORDER BY year_count ASC
""")
rows = cur.fetchall()

stats = {}
zero_years = []
one_year = []
multi_years = []

for r in rows:
    yc = r["year_count"]
    stats[yc] = stats.get(yc, 0) + 1
    if yc == 0:
        zero_years.append((r["org_number"], r["name"]))
    elif yc == 1:
        one_year.append((r["org_number"], r["name"], r["years"]))
    else:
        multi_years.append((r["org_number"], r["name"], r["years"]))

print("Distribution of financial years per company:")
for yc, count in sorted(stats.items()):
    print(f"  {yc} year(s): {count} companies")

print(f"\nCompanies with 0 financial records ({len(zero_years)}):")
for org, name in zero_years[:10]:
    print(f"  {org}: {name}")

print(f"\nCompanies with only 1 financial record ({len(one_year)}):")
for org, name, yrs in one_year[:10]:
    print(f"  {org}: {name} (FY {yrs})")

print(f"\nCompanies with multi-year financial records ({len(multi_years)}):")
for org, name, yrs in multi_years[:10]:
    print(f"  {org}: {name} (FY {yrs})")
