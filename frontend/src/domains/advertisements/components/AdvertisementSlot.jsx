import React from "react";
import { ArrowRight, Sparkles } from "lucide-react";

/**
 * AdvertisementSlot — Available sponsored placement placeholder card.
 *
 * Communicates that a live ad slot is open without pretending an advertiser exists.
 * Features a subtle dashed border and opens the Advertise modal on click.
 */
export default function AdvertisementSlot({
  slotNumber = 1,
  totalSlots = 10,
  onAdvertise,
  compact = false,
}) {
  return (
    <div
      className="available-ad-slot"
      role="button"
      tabIndex={0}
      onClick={onAdvertise}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onAdvertise && onAdvertise();
        }
      }}
      aria-label={`Available advertising slot ${slotNumber} of ${totalSlots} — click to advertise`}
    >
      <div className="available-ad-slot-inner">
        <div className="available-ad-slot-header">
          <span className="available-ad-pill">
            <span className="available-ad-dot" />
            LIVE SPONSORED
          </span>
          <span className="available-ad-ratio">{slotNumber}/{totalSlots} Open</span>
        </div>

        <div className="available-ad-title">
          <span>Advertise with Us</span>
          <ArrowRight size={11} strokeWidth={2.4} />
        </div>

        <p className="available-ad-desc">
          Continuous rotating sponsored placement across desktop rails & mobile strip.
        </p>
      </div>
    </div>
  );
}
