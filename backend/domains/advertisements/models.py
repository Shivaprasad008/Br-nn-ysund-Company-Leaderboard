"""Advertisement domain database initialization and schema definitions."""
from __future__ import annotations
import sqlite3

def init_advertisement_tables(conn: sqlite3.Connection) -> None:
    """Create advertisements and analytics tables and seed default curated campaigns."""
    cur = conn.cursor()
    
    cur.execute("""
    CREATE TABLE IF NOT EXISTS advertisements (
        id TEXT PRIMARY KEY,
        advertiser_id TEXT,
        title TEXT NOT NULL,
        category TEXT,
        description TEXT NOT NULL,
        logo_url TEXT,
        creative_url TEXT,
        cta_text TEXT NOT NULL,
        target_url TEXT NOT NULL,
        placement TEXT NOT NULL DEFAULT 'all',
        package TEXT NOT NULL DEFAULT 'live_sponsored',
        duration_days INTEGER NOT NULL DEFAULT 30,
        status TEXT NOT NULL DEFAULT 'pending_review',
        start_at TEXT,
        end_at TEXT,
        priority INTEGER NOT NULL DEFAULT 1,
        payment_status TEXT NOT NULL DEFAULT 'pending',
        payment_id TEXT,
        screening_status TEXT NOT NULL DEFAULT 'compatible',
        screening_notes TEXT,
        color_key TEXT DEFAULT 'blue',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    """)

    cur.execute("""
    CREATE TABLE IF NOT EXISTS ad_analytics_events (
        id TEXT PRIMARY KEY,
        advertisement_id TEXT NOT NULL,
        event_type TEXT NOT NULL,
        ip_hash TEXT,
        user_agent TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (advertisement_id) REFERENCES advertisements(id) ON DELETE CASCADE
    );
    """)

    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_ads_status_dates 
    ON advertisements(status, payment_status, start_at, end_at);
    """)

    cur.execute("""
    CREATE INDEX IF NOT EXISTS idx_ad_analytics_ad_event 
    ON ad_analytics_events(advertisement_id, event_type);
    """)

    # Seed curated default platform campaigns so that impressions and clicks
    # on frontend fallback/curated advertisements resolve and satisfy foreign key constraints.
    default_ads = [
        # Left rail campaigns
        ("nordic-api", "Nordic Data API", "BRREG Webhooks", "Live corporate filings & bankruptcy alerts into Visma, SAP, Salesforce.", "Get API Access", "https://data.brreg.no", "left", "blue"),
        ("altinn-sync-pro", "AltinnSync Pro", "Automated Filings", "Direct Altinn REST API pipeline for statutory MVA and annual report filings.", "Explore API", "https://altinn.no", "left", "cyan"),
        ("visma-connect", "Visma Connect", "Accounting Suite", "Instant synchronization between Norwegian bank accounts and statutory ledger.", "Connect ERP", "https://visma.no", "left", "green"),
        ("tripletex-bridge", "Tripletex Bridge", "Salary & MVA", "Automate A-melding reports and statutory employer contributions directly.", "Learn More", "https://tripletex.no", "left", "emerald"),
        ("nordic-vault", "Nordic Vault", "Statutory Archive", "Tamper-proof financial archive meeting Norwegian bokføringsloven rules.", "Start Trial", "https://regjeringen.no", "left", "slate"),
        ("fiken-sync", "Fiken SmartSync", "SME Reporting", "Zero-effort annual financial statements for Norwegian small commercial AS.", "View Demo", "https://fiken.no", "left", "indigo"),
        ("vipps-business", "Vipps Corporate", "B2B Recurring", "Automated recurring e-invoicing directly integrated with Norwegian BankID.", "Activate Vipps", "https://vipps.no", "left", "pink"),
        ("two-payments", "Two B2B Invoicing", "Net 30 Credit", "Instant credit check and risk-free invoice factoring for Nordic e-commerce.", "Integrate Now", "https://two.inc", "left", "rose"),
        ("dnb-connect-api", "DNB Open Banking", "Treasury Feeds", "Direct corporate bank reconciliation feeds for CFOs and accounting teams.", "Request Key", "https://dnb.no", "left", "cyan"),
        # Right rail campaigns
        ("profftracker", "ProffTracker", "Market Share", "Track market share shifts and top enterprise revenue growth in Scandinavia.", "Track Market", "https://proff.no", "right", "amber"),
        ("nordic-ma-hub", "Nordic M&A Hub", "Deal Intelligence", "Verified transaction comps and EV/EBITDA multiples for Norwegian deals.", "Access M&A", "https://oslobors.no", "right", "purple"),
        ("advokat-nordic", "Advokat Nordic", "Corporate Counsel", "Specialized legal counsel on Norwegian company law & statutory compliance.", "Consult Now", "https://advokatforeningen.no", "right", "purple"),
        ("aksjebok-no", "Aksjebok.no", "Cap Table Engine", "Digital shareholder register compliant with Norwegian AS requirements.", "Open Register", "https://aksjebok.no", "right", "blue"),
        ("taxlink", "TaxLink Norway", "VAT & Filing", "Automated MVA reports and Altinn submissions for certified accountants.", "Learn More", "https://skatteetaten.no", "right", "amber"),
        ("scandi-credit", "ScandiCredit Risk", "Credit Scoring", "Predictive bankruptcy scoring and payment default monitors for Nordic firms.", "Check Risk", "https://bisnode.no", "right", "orange"),
        ("nordic-green-esg", "Nordic Green ESG", "CSRD Compliance", "Corporate sustainability reporting compliant with EU CSRD and Åpenhetsloven.", "Start Audit", "https://miljodirektoratet.no", "right", "green"),
        ("klimastatus-as", "Klimastatus AS", "Carbon Ledger", "Scope 1-3 carbon accounting directly linked to Norwegian company register.", "View Ledger", "https://klimastatus.no", "right", "cyan"),
        ("ecofiling-nordic", "EcoFiling Nordic", "Green Taxonomy", "Verified EU Taxonomy reporting integrated with Regnskapsregisteret filings.", "Read Guide", "https://regjeringen.no", "right", "amber"),
        # Mobile ad strip
        ("m-nordic-api", "Nordic Data API", "BRREG Webhooks", "Live corporate filings into Visma, SAP, Salesforce.", "Get API Access", "https://data.brreg.no", "all", "blue"),
        ("m-fintrack", "FinTrack.no", "Revenue Analytics", "Benchmark company growth against Norwegian peers.", "View Analytics", "https://proff.no", "all", "green"),
        ("m-visma", "Visma Connect", "Accounting Suite", "Automate Norwegian GAAP with real-time BRREG feeds.", "Connect ERP", "https://visma.no", "all", "purple"),
        ("m-kredittwatch", "KredittWatch", "Portfolio Monitor", "Continuous solvency alerts and credit grade shifts.", "Monitor Risk", "https://bisnode.no", "all", "cyan"),
        ("m-complianceos", "ComplianceOS", "Due Diligence", "Instant risk scoring on 900k+ Norwegian enterprises.", "Check Compliance", "https://regjeringen.no", "all", "red"),
        ("m-growthmetrics", "GrowthMetrics", "Market Intel", "Sector revenue benchmarks & competitive intelligence.", "Explore Intel", "https://proff.no", "all", "orange"),
    ]

    for ad_id, title, cat, desc, cta, url, placement, color in default_ads:
        cur.execute("""
        INSERT OR IGNORE INTO advertisements (
            id, title, category, description, cta_text, target_url, placement,
            package, duration_days, status, start_at, end_at, priority,
            payment_status, screening_status, color_key
        ) VALUES (
            ?, ?, ?, ?, ?, ?, ?,
            'live_sponsored', 365, 'live', NULL, NULL, 1,
            'paid', 'compatible', ?
        )
        """, (ad_id, title, cat, desc, cta, url, placement, color))

    conn.commit()
