import React from "react";
import { ArrowUpRight, Pause, Building2, Sparkles, CheckCircle2 } from "lucide-react";
import { recordAdClick } from "../api";

export default function AdvertisementCard({
  ad,
  currentIndex = 0,
  totalAds = 1,
  isHovered = false,
  isPaused = false,
  onSelectIndex = null,
}) {
  if (!ad) return null;

  const Icon = ad.icon || Building2;
  const targetUrl = ad.targetUrl || ad.target_url;

  const handleClick = (e) => {
    if (ad.id) {
      recordAdClick(ad.id);
    }
    if (targetUrl) {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      className={`side-ad-card modern-ad-card ad-color-${ad.colorKey || "blue"} ${isHovered ? "is-hovered" : ""}`}
      onClick={handleClick}
      role="article"
      aria-label={`Sponsored advertisement: ${ad.name}`}
    >
      {/* 1. Header: Sleek SPONSORED chip + Rotation dots */}
      <div className="side-ad-top-row">
        <div className="side-ad-sponsor-pill">
          <span className="side-ad-sponsor-dot" />
          <span className="side-ad-sponsor-text">SPONSORED</span>
        </div>

        <div className="rotating-ad-nav">
          {isPaused ? (
            <span className="rotating-ad-paused-badge">
              <Pause size={8} strokeWidth={2.5} />
              <span>PAUSED</span>
            </span>
          ) : totalAds > 1 ? (
            <div className="rotating-dots-track" role="tablist" aria-label="Ad rotation index">
              {Array.from({ length: totalAds }).map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  className={`rotating-dot ${idx === currentIndex ? "active" : ""}`}
                  onClick={(e) => onSelectIndex && onSelectIndex(idx, e)}
                  title={`View ad ${idx + 1} of ${totalAds}`}
                  aria-label={`Ad ${idx + 1} of ${totalAds}`}
                />
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {/* 2. Main Animated Content */}
      <div key={ad.id || `${ad.name}-${currentIndex}`} className="rotating-ad-content">
        <div className="side-ad-header">
          <div
            className="side-ad-icon-box"
            style={{
              background: ad.iconBg || "rgba(37,99,235,0.10)",
              borderColor: ad.border || "rgba(37,99,235,0.22)",
            }}
          >
            {ad.logoUrl ? (
              <img
                src={ad.logoUrl}
                alt={ad.name}
                className="side-ad-logo-img"
                onError={(e) => {
                  e.target.style.display = "none";
                  e.target.nextSibling && (e.target.nextSibling.style.display = "flex");
                }}
              />
            ) : null}
            <Icon
              size={13}
              style={{
                color: ad.iconColor || "#2563EB",
                display: ad.logoUrl ? "none" : "block",
              }}
              strokeWidth={2.2}
            />
          </div>

          <div className="side-ad-name-col">
            <span className="side-ad-name" title={ad.name}>
              {ad.name}
            </span>
            <span className="side-ad-tagline-badge" style={{ color: ad.tagColor || "#2563EB" }}>
              {ad.tagline}
            </span>
          </div>
        </div>

        <p className="side-ad-desc">{ad.desc}</p>

        <div className="side-ad-footer">
          <div className="side-ad-cta-btn">
            <span>{ad.cta || "Learn More"}</span>
            <ArrowUpRight size={11} strokeWidth={2.5} className="side-ad-cta-arrow" />
          </div>
        </div>
      </div>
    </div>
  );
}
