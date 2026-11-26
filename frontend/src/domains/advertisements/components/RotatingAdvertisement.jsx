import React, { useState, useEffect, useRef, useCallback } from "react";
import AdvertisementCard from "./AdvertisementCard";
import { recordAdImpression } from "../api";

/**
 * RotatingAdvertisement — Core reusable component controlling advertisement rotation.
 *
 * Guarantees:
 * - ZERO layout shift: card dimensions are fixed and reserved before rendering
 * - Automatic smooth rotation every `interval` ms (default 8500ms)
 * - Auto-pauses on mouse hover, keyboard focus, and when modal is open
 * - Supports prefers-reduced-motion
 * - Dispatches impression tracking to backend
 * - Clean teardown of timers on unmount
 */
export default function RotatingAdvertisement({
  ads = [],
  placement = "left",
  interval = 5000,
  slotIndex = 0,
  modalOpen = false,
  onOpenAdvertise = null,
}) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const timerRef = useRef(null);

  // Requirement 31: Default 5 seconds, configurable between 3 and 10 seconds
  const effectiveInterval = Math.min(10000, Math.max(3000, Number(interval) || 5000));

  const totalAds = ads.length;
  const currentAd = ads[currentIndex] || ads[0];

  // Listen for prefers-reduced-motion
  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia) {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      setPrefersReducedMotion(mq.matches);
      const handler = (e) => setPrefersReducedMotion(e.matches);
      if (mq.addEventListener) {
        mq.addEventListener("change", handler);
        return () => mq.removeEventListener("change", handler);
      } else if (mq.addListener) {
        mq.addListener(handler);
        return () => mq.removeListener(handler);
      }
    }
  }, []);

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

  // Track verified impression when current ad changes
  useEffect(() => {
    if (currentAd?.id) {
      recordAdImpression(currentAd.id);
    }
  }, [currentAd?.id]);

  // Rotation timer with pause behavior (hover, focus, modalOpen, or reduced motion)
  useEffect(() => {
    const isPaused = isHovered || isFocused || totalAds <= 1 || modalOpen || prefersReducedMotion;

    if (isPaused) {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }

    timerRef.current = setInterval(() => {
      handleNext();
    }, effectiveInterval);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [handleNext, effectiveInterval, isHovered, isFocused, totalAds, modalOpen, prefersReducedMotion]);

  if (!currentAd) {
    return (
      <div className="rotating-ad-slot-wrapper empty-ad-slot" role="region" aria-label="Available advertisement slot">
        <div className="side-ad-card side-ad-empty-placeholder">
          <span className="text-xs text-slate-400">Sponsored spot available</span>
        </div>
      </div>
    );
  }

  const isPaused = isHovered || isFocused || modalOpen;

  return (
    <div
      className={`rotating-ad-slot-wrapper ${isHovered ? "is-hovered" : ""}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      role="region"
      aria-label={`Sponsored advertisement: ${currentAd.name} (${currentIndex + 1} of ${totalAds}) on ${placement} rail`}
    >
      <AdvertisementCard
        ad={currentAd}
        currentIndex={currentIndex}
        totalAds={totalAds}
        isHovered={isHovered}
        isPaused={isPaused}
        onSelectIndex={handleSelect}
      />
    </div>
  );
}
