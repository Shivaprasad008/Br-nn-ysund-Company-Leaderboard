"""Advertisement domain business logic and database operations."""
from __future__ import annotations
import uuid
import sqlite3
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any

from .schemas import (
    AdPackageInfo, AdvertisementCreate, AdvertisementUpdateStatus,
    AdvertisementResponse, AdvertisementAnalytics, AdScreeningRequest
)
from .screening import screen_advertisement

# Backend configurable packages
CONFIGURED_PACKAGES: Dict[str, AdPackageInfo] = {
    "live_sponsored": AdPackageInfo(
        id="live_sponsored",
        name="LIVE SPONSORED",
        tagline="Continuous rotating placements across platform side rails",
        description="Your enterprise appears in active rotating sponsored cards across the Norway Company Intelligence platform with guaranteed organic rotation waves.",
        badge="MOST POPULAR",
        color="#2563EB",
        placements=["left", "right", "featured"],
        features=[
            "Active rotating sponsored placements across all company pages",
            "Staggered non-jarring crossfade transitions (8–10s intervals)",
            "Zero layout shift guarantee in desktop 3-column grid",
            "Auto-pauses when user hovers or interacts with your ad",
            "Direct verified outbound link with custom action CTA",
            "Real-time impression & click analytics tracking"
        ],
        pricing_nok={
            7: 1900.0,
            14: 3400.0,
            30: 5900.0
        }
    ),
    "featured_placement": AdPackageInfo(
        id="featured_placement",
        name="FEATURED PLACEMENT",
        tagline="Top-tier prominence across search and leaderboards",
        description="Pinned top-rotation frequency across both left and right side rails plus prominent mobile ad strip placement.",
        badge="HIGH VISIBILITY",
        color="#7C3AED",
        placements=["left", "right", "featured"],
        features=[
            "Priority rotation weighting (2x frequency over standard slots)",
            "Displays on desktop side rails and mobile sponsored strip",
            "Highlighted color accent and elevated card presence",
            "Detailed CTR and impression performance reports"
        ],
        pricing_nok={
            7: 1400.0,
            14: 2500.0,
            30: 4500.0
        }
    ),
    "sidebar_ad": AdPackageInfo(
        id="sidebar_ad",
        name="SIDEBAR AD",
        tagline="Dedicated compact side-column sponsorship",
        description="Targeted rotating card in the designated left or right advertisement column of the main company leaderboard.",
        badge=None,
        color="#0891B2",
        placements=["left", "right"],
        features=[
            "Reliable placement in designated side ad column",
            "Fixed container dimensions — never covers content",
            "Configurable duration (7, 14, 30 days)",
            "Verified click tracking"
        ],
        pricing_nok={
            7: 950.0,
            14: 1750.0,
            30: 2900.0
        }
    ),
    "promotional_banner": AdPackageInfo(
        id="promotional_banner",
        name="PROMOTIONAL BANNER",
        tagline="Strategic banner spot across data sections",
        description="Full-width compact sponsored band embedded seamlessly between company intelligence data modules.",
        badge="CUSTOM",
        color="#D97706",
        placements=["featured"],
        features=[
            "Inline high-contrast sponsored banner",
            "Appears between leaderboard sections",
            "Tailored for major product launches or enterprise events"
        ],
        pricing_nok={
            7: 1200.0,
            14: 2200.0,
            30: 3800.0
        }
    )
}

def get_packages() -> List[AdPackageInfo]:
    """Return all configured advertising packages."""
    return list(CONFIGURED_PACKAGES.values())

def get_package_price(package_id: str, duration_days: int) -> Optional[float]:
    """Retrieve backend configured price or None if not configured."""
    pkg = CONFIGURED_PACKAGES.get(package_id)
    if not pkg:
        return None
    return pkg.pricing_nok.get(duration_days)

def row_to_ad_response(row: sqlite3.Row) -> AdvertisementResponse:
    return AdvertisementResponse(
        id=row["id"],
        advertiser_id=row["advertiser_id"],
        title=row["title"],
        category=row["category"],
        description=row["description"],
        logo_url=row["logo_url"],
        creative_url=row["creative_url"],
        cta_text=row["cta_text"],
        target_url=row["target_url"],
        placement=row["placement"],
        package=row["package"],
        duration_days=row["duration_days"],
        status=row["status"],
        start_at=row["start_at"],
        end_at=row["end_at"],
        priority=row["priority"],
        payment_status=row["payment_status"],
        payment_id=row["payment_id"],
        screening_status=row["screening_status"],
        screening_notes=row["screening_notes"],
        color_key=row["color_key"] or "blue",
        created_at=row["created_at"],
        updated_at=row["updated_at"]
    )

def create_ad(conn: sqlite3.Connection, data: AdvertisementCreate, advertiser_id: Optional[str] = None) -> AdvertisementResponse:
    """Create a new advertisement after automated AI screening."""
    # 1. Run AI screening
    screen_req = AdScreeningRequest(
        title=data.title,
        category=data.category,
        description=data.description,
        cta_text=data.cta_text,
        target_url=data.target_url,
        logo_url=data.logo_url
    )
    screening = screen_advertisement(screen_req)

    ad_id = str(uuid.uuid4())
    now_utc = datetime.now(timezone.utc).isoformat()
    
    # Priority based on package
    priority = 2 if data.package == "featured_placement" else 1

    cur = conn.cursor()
    cur.execute("""
    INSERT INTO advertisements (
        id, advertiser_id, title, category, description, logo_url, creative_url,
        cta_text, target_url, placement, package, duration_days, status,
        start_at, end_at, priority, payment_status, screening_status,
        screening_notes, color_key, created_at, updated_at
    ) VALUES (
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, 'pending_review',
        NULL, NULL, ?, 'pending', ?,
        ?, ?, ?, ?
    )
    """, (
        ad_id, advertiser_id, data.title, data.category, data.description,
        data.logo_url, data.creative_url, data.cta_text, data.target_url,
        data.placement, data.package, data.duration_days, priority,
        screening.status, "; ".join([c.detail for c in screening.checks if not c.passed] or ["AI screening passed"]),
        data.color_key or "blue", now_utc, now_utc
    ))
    conn.commit()

    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    row = cur.fetchone()
    return row_to_ad_response(row)

def get_active_ads(conn: sqlite3.Connection, placement: Optional[str] = None) -> List[AdvertisementResponse]:
    """Return only ads that are currently LIVE, verified paid, and within valid schedule."""
    now_utc = datetime.now(timezone.utc).isoformat()
    cur = conn.cursor()

    query = """
    SELECT * FROM advertisements 
    WHERE status = 'live' 
      AND payment_status = 'paid'
      AND (start_at IS NULL OR start_at <= ?)
      AND (end_at IS NULL OR end_at >= ?)
    """
    params = [now_utc, now_utc]

    if placement and placement not in ("all", "both"):
        query += " AND (placement = ? OR placement = 'all' OR placement = 'featured')"
        params.append(placement)

    query += " ORDER BY priority DESC, created_at DESC"

    cur.execute(query, params)
    rows = cur.fetchall()
    return [row_to_ad_response(r) for r in rows]

def get_all_ads_admin(conn: sqlite3.Connection) -> List[AdvertisementResponse]:
    """Admin view: returns all advertisements regardless of status."""
    cur = conn.cursor()
    cur.execute("SELECT * FROM advertisements ORDER BY created_at DESC")
    rows = cur.fetchall()
    return [row_to_ad_response(r) for r in rows]

def get_ad_by_id(conn: sqlite3.Connection, ad_id: str) -> Optional[AdvertisementResponse]:
    cur = conn.cursor()
    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    row = cur.fetchone()
    if not row:
        return None
    return row_to_ad_response(row)

def update_ad_status(conn: sqlite3.Connection, ad_id: str, update: AdvertisementUpdateStatus) -> Optional[AdvertisementResponse]:
    """Updates status, schedule, or priority of an advertisement."""
    cur = conn.cursor()
    now_utc = datetime.now(timezone.utc)
    
    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    row = cur.fetchone()
    if not row:
        return None

    # Calculate default start_at and end_at if going live without explicit dates
    start_at = update.start_at or row["start_at"]
    end_at = update.end_at or row["end_at"]

    if update.status == "live" and not start_at:
        start_at = now_utc.isoformat()
        duration_days = row["duration_days"] or 30
        end_at = (now_utc + timedelta(days=duration_days)).isoformat()

    priority = update.priority if update.priority is not None else row["priority"]
    now_str = now_utc.isoformat()

    cur.execute("""
    UPDATE advertisements 
    SET status = ?, priority = ?, start_at = ?, end_at = ?, updated_at = ?
    WHERE id = ?
    """, (update.status, priority, start_at, end_at, now_str, ad_id))
    conn.commit()

    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    updated_row = cur.fetchone()
    return row_to_ad_response(updated_row)

def record_ad_event(conn: sqlite3.Connection, ad_id: str, event_type: str, ip_hash: Optional[str] = None, user_agent: Optional[str] = None) -> bool:
    """Record a real impression or click event safely without failing foreign key constraints."""
    if event_type not in ("impression", "click"):
        return False

    cur = conn.cursor()
    # Verify the advertisement exists first
    cur.execute("SELECT id FROM advertisements WHERE id = ?", (ad_id,))
    if not cur.fetchone():
        return False

    event_id = str(uuid.uuid4())
    now_str = datetime.now(timezone.utc).isoformat()
    try:
        cur.execute("""
        INSERT INTO ad_analytics_events (id, advertisement_id, event_type, ip_hash, user_agent, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
        """, (event_id, ad_id, event_type, ip_hash, user_agent, now_str))
        conn.commit()
        return True
    except sqlite3.IntegrityError:
        conn.rollback()
        return False

def get_ad_analytics(conn: sqlite3.Connection, ad_id: str) -> Optional[AdvertisementAnalytics]:
    """Calculate actual real analytics for an advertisement. Never fake numbers."""
    cur = conn.cursor()
    cur.execute("SELECT * FROM advertisements WHERE id = ?", (ad_id,))
    ad = cur.fetchone()
    if not ad:
        return None

    cur.execute("""
    SELECT 
        COUNT(CASE WHEN event_type = 'impression' THEN 1 END) as impressions,
        COUNT(CASE WHEN event_type = 'click' THEN 1 END) as clicks
    FROM ad_analytics_events
    WHERE advertisement_id = ?
    """, (ad_id,))
    counts = cur.fetchone()
    impressions = counts["impressions"] if counts else 0
    clicks = counts["clicks"] if counts else 0

    ctr = round((clicks / impressions) * 100, 2) if impressions > 0 else 0.0

    # Calculate actual spend if paid
    price = get_package_price(ad["package"], ad["duration_days"])
    spend = price if ad["payment_status"] == "paid" else 0.0

    return AdvertisementAnalytics(
        advertisement_id=ad_id,
        impressions=impressions,
        clicks=clicks,
        ctr_percent=ctr if impressions > 0 else None,
        spend_nok=spend,
        payment_status=ad["payment_status"],
        status=ad["status"],
        start_at=ad["start_at"],
        end_at=ad["end_at"],
        has_analytics=(impressions > 0 or clicks > 0)
    )
