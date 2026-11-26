import React, { useState, useEffect, useRef } from "react";
import {
  ArrowUpRight, Building2, Info, X, Radio, ChevronRight,
  Database, Shield, TrendingUp, CreditCard, Layers
} from "lucide-react";

const TOP_BANNER_CAMPAIGNS = [
  {
    id: "nordic-data-api",
    name: "NORDIC DATA API",
    tagline: "ERP & CRM CONNECTOR",
    title: "Automate Due Diligence & Accounting Audits with Live Brønnøysund Webhooks",
    desc: "Sync verified Norwegian corporate filings, NGAAP balance sheets, and real-time bankruptcy alerts directly into Visma, SAP, and Salesforce.",
    cta: "Request API Demo",
    sponsorUrl: "https://data.brreg.no",
    icon: Database,
    color: "#2563EB",
    bg: "rgba(37, 99, 235, 0.08)",
  },
  {
    id: "visma-connect",
    name: "VISMA CONNECT",
    tagline: "ACCOUNTING AUTOMATION",
    title: "Official Norwegian GAAP & MVA Accounting Pipeline for High-Growth Enterprises",
    desc: "Direct integration with Regnskapsregisteret statutory filings. Reconcile corporate accounts, annual returns, and audit notes automatically.",
    cta: "Connect ERP",
    sponsorUrl: "https://www.visma.no",
    icon: Shield,
    color: "#059669",
    bg: "rgba(5, 150, 105, 0.08)",
  },
  {
    id: "dnb-treasury",
    name: "DNB OPEN BANKING",
    tagline: "CORPORATE TREASURY FEEDS",
    title: "Direct Corporate Bank Reconciliation & Treasury Feeds for Enterprise CFOs",
    desc: "Automate liquidity monitors and balance reporting for Norwegian corporations with instant Norges Bank statutory exchange normalization.",
    cta: "Request API Key",
    sponsorUrl: "https://developer.dnb.no",
    icon: CreditCard,
    color: "#0284C7",
    bg: "rgba(2, 132, 199, 0.08)",
  },
  {
    id: "proff-tracker",
    name: "PROFFTRACKER INTEL",
    tagline: "SECTOR MARKET SHARE",
    title: "Benchmark Company Growth & Market Share Against Norwegian Industry Peers",
    desc: "Track statutory accounting submissions in real time across Oslo, Bergen, Stavanger, and Trondheim with continuous financial intelligence.",
    cta: "Track Market",
    sponsorUrl: "https://proff.no",
    icon: TrendingUp,
    color: "#7C3AED",
    bg: "rgba(124, 58, 237, 0.08)",
  },
];

/**
 * AdSlot — Standard IAB 970x90 / 728x90 Top Advertisement Banner.
 * Positioned prominently at the top of the homepage discovery experience.
 */
export default function AdSlot({
  slotId = "top-leaderboard-banner",
  variant = "horizontal",
  children,
  className = "",
  onOpenAdvertise,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // Auto-rotate every 7 seconds
  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % TOP_BANNER_CAMPAIGNS.length);
    }, 7000);
    return () => clearInterval(interval);
  }, [isPaused]);

  const currentAd = TOP_BANNER_CAMPAIGNS[currentIndex];
  const Icon = currentAd.icon;

  const handleBannerClick = () => {
    if (onOpenAdvertise) {
      onOpenAdvertise();
    } else {
      setModalOpen(true);
    }
  };

  return (
    <aside
      className={`ad-slot-wrapper ${variant} ${className}`}
      aria-label="Sponsored Advertisement Banner"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
    >
      <div className="ad-slot-container" id={`ad-${slotId}`}>
        {/* Top Header Tags */}
        <div className="ad-slot-header-tags">
          <div className="ad-slot-left-meta">
            <span className="ad-slot-badge">ADVERTISEMENT</span>
            <span className="ad-slot-live-indicator" title="Live enterprise rotation">
              <span className="ad-slot-live-dot" />
              <Radio size={8} strokeWidth={2.5} />
              <span>LIVE</span>
            </span>
          </div>

          <div className="ad-slot-right-meta">
            {/* Rotation Dots */}
            <div className="ad-slot-dots" aria-label="Ad rotation indicator">
              {TOP_BANNER_CAMPAIGNS.map((ad, idx) => (
                <button
                  key={ad.id}
                  type="button"
                  className={`ad-slot-dot-btn ${idx === currentIndex ? "active" : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                  title={`View ${ad.name} sponsor`}
                  aria-label={`Slide ${idx + 1}`}
                />
              ))}
            </div>

            <button
              type="button"
              className="ad-slot-book-btn"
              onClick={(e) => {
                e.stopPropagation();
                if (onOpenAdvertise) onOpenAdvertise();
                else setModalOpen(true);
              }}
              title="Book this top banner ad slot"
            >
              <span>Promote Company ↗</span>
            </button>
          </div>
        </div>

        {children ? (
          <div className="ad-slot-content">{children}</div>
        ) : (
          <div
            className="sample-ad-banner"
            onClick={handleBannerClick}
            role="button"
            tabIndex={0}
            title={`${currentAd.name} — Click to explore or book this ad placement`}
          >
            {/* Left: Brand Logo Block */}
            <div className="sample-ad-logo-wrap">
              <div
                className="sample-ad-logo"
                style={{ backgroundColor: currentAd.color }}
              >
                <Icon size={16} strokeWidth={2.2} />
              </div>
              <div className="sample-ad-brand-text">
                <span className="sample-ad-brand-name">{currentAd.name}</span>
                <span className="sample-ad-brand-sub" style={{ color: currentAd.color }}>
                  {currentAd.tagline}
                </span>
              </div>
            </div>

            {/* Center: Compelling Enterprise Ad Copy */}
            <div className="sample-ad-copy">
              <strong className="sample-ad-title">
                {currentAd.title}
              </strong>
              <p className="sample-ad-desc">
                {currentAd.desc}
              </p>
            </div>

            {/* Right: CTA Button & Sponsor Link */}
            <div className="sample-ad-cta-col">
              <button
                type="button"
                className="sample-ad-btn"
                style={{
                  backgroundColor: currentAd.color,
                  borderColor: currentAd.color,
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleBannerClick();
                }}
              >
                <span>{currentAd.cta}</span>
                <ArrowUpRight size={11} strokeWidth={2.4} />
              </button>
              <span className="sample-ad-sponsor-link">
                Sponsored Partner · IAB 970×90
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Info Dialog for Ad Unit Specifications */}
      {modalOpen && (
        <div className="sample-ad-modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="sample-ad-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="sample-ad-modal-header">
              <div className="sample-ad-modal-title-row">
                <Info size={15} color="var(--accent-blue)" />
                <h4>Top Enterprise Advertising Placement</h4>
              </div>
              <button
                type="button"
                className="sample-ad-modal-close"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <X size={15} />
              </button>
            </div>
            <div className="sample-ad-modal-body">
              <p>
                This is the premium <strong>IAB Standard 970×90 / 728×90 Top Leaderboard Banner</strong> position on Norway Enterprise Revenue Leaderboard.
              </p>
              <div className="sample-ad-specs-grid">
                <div><strong>Placement:</strong> Homepage Top Strip (Above Discovery Hero)</div>
                <div><strong>Audience:</strong> 100% Verified Norwegian Executives & Financial Auditors</div>
                <div><strong>Standard Formats:</strong> 970×90, 728×90, 320×100 responsive</div>
                <div><strong>Live Analytics:</strong> Verified CTR, Impression Tracking & Domain Target</div>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", marginTop: "0.5rem" }}>
                To book this ad slot or start an official partnership campaign, contact <strong>partnerships@norwayintelligence.no</strong> or use the Advertise button in the top navigation.
              </p>
            </div>
            <div className="sample-ad-modal-footer">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setModalOpen(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
