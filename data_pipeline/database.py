"""
Database connection and schema setup for Norway Company Leaderboard.
Uses SQLite with WAL mode, foreign keys, and indexes for performance.
"""
import sqlite3
import os
from typing import Optional

DEFAULT_DB_PATH = os.path.join(os.path.dirname(os.path.dirname(__file__)), "norway_leaderboard.db")


def get_connection(db_path: Optional[str] = None) -> sqlite3.Connection:
    """Creates a connection with row_factory set to sqlite3.Row and foreign keys enabled."""
    path = db_path or os.environ.get("DATABASE_URL", "").replace("sqlite:///", "") or DEFAULT_DB_PATH
    conn = sqlite3.connect(path, timeout=30.0, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA synchronous = NORMAL;")
    return conn


def init_db(db_path: Optional[str] = None) -> None:
    """Initializes all required tables and indexes."""
    conn = get_connection(db_path)
    cur = conn.cursor()

    # 1. Companies Table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS companies (
        org_number TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        name_normalized TEXT NOT NULL,
        org_form_code TEXT,
        org_form_name TEXT,
        nace_code TEXT,
        nace_description TEXT,
        category_id TEXT NOT NULL,
        category_name TEXT NOT NULL,
        address TEXT,
        postal_code TEXT,
        city TEXT,
        municipality TEXT,
        municipality_number TEXT,
        county TEXT,
        registration_date TEXT,
        is_in_liquidation INTEGER DEFAULT 0,
        is_bankrupt INTEGER DEFAULT 0,
        employee_count INTEGER DEFAULT 0,
        registered_in_mva INTEGER DEFAULT 0,
        last_submitted_annual_account_year INTEGER,
        website TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)

    # 2. Financial Records Table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS financial_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        org_number TEXT NOT NULL,
        financial_year INTEGER NOT NULL,
        period_start TEXT,
        period_end TEXT,
        account_type TEXT DEFAULT 'SELSKAP',
        revenue REAL,
        revenue_nok REAL,
        exchange_rate_to_nok REAL,
        exchange_rate_source TEXT,
        operating_profit REAL,
        ordinary_result_before_tax REAL,
        annual_result REAL,
        currency TEXT DEFAULT 'NOK',
        revenue_field_used TEXT,
        extraction_status TEXT NOT NULL,
        uncertainty_reason TEXT,
        source_api TEXT NOT NULL DEFAULT 'regnskapsregisteret',
        source_reference_id TEXT,
        retrieved_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (org_number) REFERENCES companies (org_number) ON DELETE CASCADE,
        UNIQUE(org_number, financial_year, account_type)
    );
    """)

    # 3. Pipeline Runs Table
    cur.execute("""
    CREATE TABLE IF NOT EXISTS pipeline_runs (
        run_id TEXT PRIMARY KEY,
        started_at TEXT NOT NULL,
        completed_at TEXT,
        status TEXT NOT NULL,
        companies_scanned INTEGER DEFAULT 0,
        companies_saved INTEGER DEFAULT 0,
        financials_fetched INTEGER DEFAULT 0,
        valid_records INTEGER DEFAULT 0,
        missing_records INTEGER DEFAULT 0,
        uncertain_records INTEGER DEFAULT 0,
        errors_count INTEGER DEFAULT 0,
        notes TEXT
    );
    """)

    # Import history is append-only so an accepted dataset never destroys the
    # source file, validation findings, or previously calculated rankings.
    cur.execute("""
    CREATE TABLE IF NOT EXISTS imports (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        media_type TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'uploaded',
        row_count INTEGER NOT NULL DEFAULT 0,
        valid_count INTEGER NOT NULL DEFAULT 0,
        duplicate_count INTEGER NOT NULL DEFAULT 0,
        conflict_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        validated_at TEXT,
        confirmed_at TEXT,
        UNIQUE(sha256)
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS import_rows (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        import_id INTEGER NOT NULL REFERENCES imports(id) ON DELETE CASCADE,
        row_number INTEGER NOT NULL,
        org_number TEXT,
        company_name TEXT,
        financial_year INTEGER,
        revenue REAL,
        operating_profit REAL,
        annual_result REAL,
        currency TEXT DEFAULT 'NOK',
        category_id TEXT DEFAULT 'other',
        category_name TEXT DEFAULT 'Other',
        raw_json TEXT NOT NULL,
        validation_status TEXT NOT NULL DEFAULT 'pending',
        validation_errors TEXT NOT NULL DEFAULT '[]',
        duplicate_of INTEGER,
        conflict_fields TEXT NOT NULL DEFAULT '[]'
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS ranking_history (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        org_number TEXT NOT NULL,
        import_id INTEGER REFERENCES imports(id),
        financial_year INTEGER NOT NULL,
        revenue REAL,
        rank_overall INTEGER,
        rank_category INTEGER,
        calculated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS company_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        org_number TEXT NOT NULL,
        import_id INTEGER REFERENCES imports(id),
        event_type TEXT NOT NULL,
        event_date TEXT NOT NULL DEFAULT (datetime('now')),
        details TEXT NOT NULL DEFAULT '{}'
    );
    """)
    cur.execute("""
    CREATE TABLE IF NOT EXISTS company_sources (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        org_number TEXT NOT NULL,
        import_id INTEGER REFERENCES imports(id),
        source_type TEXT NOT NULL,
        source_reference TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)
    cur.execute("CREATE INDEX IF NOT EXISTS idx_import_rows_import ON import_rows(import_id);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_ranking_history_org ON ranking_history(org_number, financial_year);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_company_events_org ON company_events(org_number, event_date);")

    # 4. Indexes for fast queries
    cur.execute("CREATE INDEX IF NOT EXISTS idx_companies_category ON companies(category_id);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_companies_municipality ON companies(municipality);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_companies_nace ON companies(nace_code);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_companies_norm_name ON companies(name_normalized);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_financial_records_org ON financial_records(org_number);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_financial_records_year ON financial_records(financial_year);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_financial_records_revenue ON financial_records(revenue);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_financial_records_revenue_nok ON financial_records(revenue_nok);")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_financial_records_status ON financial_records(extraction_status);")

    # 5. Full-Text Search Virtual Table (FTS5) for instant Norwegian search
    cur.execute("""
    CREATE VIRTUAL TABLE IF NOT EXISTS companies_fts USING fts5(
        org_number,
        name,
        name_normalized,
        municipality,
        city,
        category_name,
        nace_description,
        content='companies',
        content_rowid='rowid'
    );
    """)

    # Triggers to keep FTS index synced
    cur.execute("""
    CREATE TRIGGER IF NOT EXISTS companies_ai AFTER INSERT ON companies BEGIN
        INSERT INTO companies_fts(rowid, org_number, name, name_normalized, municipality, city, category_name, nace_description)
        VALUES (new.rowid, new.org_number, new.name, new.name_normalized, new.municipality, new.city, new.category_name, new.nace_description);
    END;
    """)

    cur.execute("""
    CREATE TRIGGER IF NOT EXISTS companies_ad AFTER DELETE ON companies BEGIN
        INSERT INTO companies_fts(companies_fts, rowid, org_number, name, name_normalized, municipality, city, category_name, nace_description)
        VALUES ('delete', old.rowid, old.org_number, old.name, old.name_normalized, old.municipality, old.city, old.category_name, old.nace_description);
    END;
    """)

    cur.execute("""
    CREATE TRIGGER IF NOT EXISTS companies_au AFTER UPDATE ON companies BEGIN
        INSERT INTO companies_fts(companies_fts, rowid, org_number, name, name_normalized, municipality, city, category_name, nace_description)
        VALUES ('delete', old.rowid, old.org_number, old.name, old.name_normalized, old.municipality, old.city, old.category_name, old.nace_description);
        INSERT INTO companies_fts(rowid, org_number, name, name_normalized, municipality, city, category_name, nace_description)
        VALUES (new.rowid, new.org_number, new.name, new.name_normalized, new.municipality, new.city, new.category_name, new.nace_description);
    END;
    """)

    conn.commit()
    conn.close()


if __name__ == "__main__":
    init_db()
    print("Database initialized successfully at", DEFAULT_DB_PATH)
