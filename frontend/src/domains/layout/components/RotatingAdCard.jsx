import React, { useState, useEffect, useRef, useCallback } from "react";
import { ArrowUpRight, Pause, Building2 } from "lucide-react";
import { recordAdImpression, recordAdClick } from "@/api";

/**
 * RotatingAdCard
 * Renders a single dynamic advertisement slot that smoothly rotates through a pool of ads.
 *
 * Strict Guarantees:
 * - Exactly fixed dimensions for zero layout shift in the central platform.
 * - Auto-pauses on hover, keyboard focus, and when any modal is open.
 * - Supports prefers-reduced-motion.
 * - Tracks impressions and verified clicks when user interacts.
 * - Smooth, subtle crossfade / slide transition (350ms).
 */
export default function RotatingAdCard({
  ads = [],
  intervalMs = 8500,
  slotIndex = 0,
  side = "left",
  modalOpen = false,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const timerRef = useRef(null);

  const totalAds = ads.length;
  const currentAd = ads[currentIndex] || ads[0];

  const handleNext = useCallback(() => {
    if (totalAds <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % totalAds);
  }, [totalAds]);

  const handleSelect = useCallback((idx, e) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    if (idx === currentIndex || totalAds <= 1) return;
    setCurrentIndex(idx);
  }, [currentIndex, totalAds]);

  // Record impression when ad changes
  useEffect(() => {
    if (currentAd?.id) {
      recordAdImpression(currentAd.id);
    }
  }, [currentAd?.id]);

  // Auto-rotation timer with pause on hover/focus/modal-open
  useEffect(() => {
    if (isHovered || isFocused || totalAds <= 1 || modalOpen) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      handleNext();
    }, intervalMs);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [handleNext, intervalMs, isHovered, isFocused, totalAds, modalOpen]);

  if (!currentAd) return null;

  const Icon = currentAd.icon;
  const targetUrl = currentAd.targetUrl || currentAd.target_url;

  const handleCardClick = (e) => {
    if (currentAd?.id) {
      recordAdClick(currentAd.id);
    }
    if (targetUrl) {
      window.open(targetUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div
      className={`rotating-ad-slot-wrapper ${isHovered ? "is-hovered" : ""}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      role="region"
      aria-label={`Sponsored advertisement: ${currentAd.name} (${currentIndex + 1} of ${totalAds})`}
    >
      <div
        className={`side-ad-card rotating-ad-card ad-color-${currentAd.colorKey || "blue"}`}
        style={{
          background: isHovered
            ? (currentAd.bg || "rgba(37,99,235,0.06)").replace("0.06", "0.10")
            : (currentAd.bg || "rgba(37,99,235,0.06)"),
          borderColor: isHovered
            ? (currentAd.iconColor || "#2563EB")
            : (currentAd.border || "rgba(37,99,235,0.18)"),
        }}
        onClick={handleCardClick}
      >
        {/* Animated Inner Content (Remounts smoothly on ad change) */}
        <div key={currentAd.id} className="rotating-ad-content">
          {/* Top Row: SPONSORED Badge + Dot Indicators / Pause */}
          <div className="side-ad-top-row">
            <span className="side-ad-label">SPONSORED</span>

            {/* Rotation Dots & Pause Indicator */}
            <div className="rotating-ad-nav" aria-hidden="true">
              {isHovered ? (
                <span className="rotating-ad-paused-badge" title="Rotation paused on hover">
                  <Pause size={7} />
                  <span>PAUSED</span>
                </span>
              ) : (
                <div className="rotating-dots-track">
                  {ads.map((ad, idx) => (
                    <button
                      key={ad.id || idx}
                      type="button"
                      className={`rotating-dot ${idx === currentIndex ? "active" : ""}`}
                      style={{
                        backgroundColor: idx === currentIndex ? (currentAd.iconColor || "#2563EB") : undefined,
                      }}
                      onClick={(e) => handleSelect(idx, e)}
                      title={`Go to ad ${idx + 1}: ${ad.name}`}
                      aria-label={`Go to ad ${idx + 1}: ${ad.name}`}
                      tabIndex={-1}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Header Row: Icon/Logo + Company Name & Category */}
          <div className="side-ad-header">
            <div
              className="side-ad-icon-box"
              style={{
                background: currentAd.iconBg || "rgba(37,99,235,0.12)",
                color: currentAd.iconColor || "#2563EB",
                borderColor: currentAd.border || "rgba(37,99,235,0.18)",
              }}
            >
              {currentAd.logoUrl || currentAd.logo_url ? (
                <img
                  src={currentAd.logoUrl || currentAd.logo_url}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "5px" }}
                />
              ) : Icon ? (
                <Icon size={13} strokeWidth={2.2} />
              ) : (
                <Building2 size={13} strokeWidth={2.2} />
              )}
            </div>
            <div className="side-ad-name-col">
              <span className="side-ad-name" title={currentAd.name}>
                {currentAd.name}
              </span>
              <span
                className="side-ad-tagline"
                style={{ color: currentAd.tagColor || "#2563EB" }}
              >
                {currentAd.tagline}
              </span>
            </div>
          </div>

          {/* Description (Strict uniform 2-line clamp) */}
          <p className="side-ad-desc">{currentAd.desc || currentAd.description}</p>

          {/* Bottom Row: CTA Button */}
          <div className="side-ad-footer">
            <button
              className="side-ad-cta"
              style={{
                color: currentAd.ctaColor || currentAd.iconColor || "#2563EB",
                borderColor: currentAd.border || "rgba(37,99,235,0.18)",
              }}
              type="button"
              aria-label={`${currentAd.cta || "Learn More"} — ${currentAd.name}`}
              onClick={(e) => {
                e.stopPropagation();
                handleCardClick(e);
              }}
            >
              <span>{currentAd.cta || currentAd.cta_text || "Learn More"}</span>
              <ArrowUpRight size={10} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
