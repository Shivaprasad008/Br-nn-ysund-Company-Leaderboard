import React from "react";
import { Clock, ShieldCheck, Activity, Calendar } from "lucide-react";

/**
 * TimeRangePillSelector — Segmented pill-shaped time selector inspired by Outbid.lol.
 * Offers "All-time", "Latest Financial Year (FY 2025)", and "Live Registry Events".
 */
export default function TimeRangePillSelector({
  selectedMode = "latest", // "all-time" | "latest" | "live"
  onSelectMode,
  latestYear = "2025",
  onYearChange,
  activeView = "leaderboard",
  onSelectView,
}) {
  const handleToggle = (mode) => {
    if (onSelectMode) onSelectMode(mode);
    if (mode === "all-time") {
      if (onYearChange) onYearChange("");
      if (onSelectView && activeView !== "leaderboard") onSelectView("leaderboard");
    } else if (mode === "latest") {
      if (onYearChange) onYearChange(latestYear);
      if (onSelectView && activeView !== "leaderboard") onSelectView("leaderboard");
    } else if (mode === "live") {
      if (onSelectView) onSelectView("live");
    }
  };

  return (
    <div className="outbid-time-selector-container">
      {/* Centered Pill Segment Control */}
      <div className="outbid-time-pill-group" role="radiogroup" aria-label="Reporting Period Selector">
        <button
          type="button"
          className={`outbid-time-pill-btn ${selectedMode === "all-time" ? "active" : ""}`}
          onClick={() => handleToggle("all-time")}
          role="radio"
          aria-checked={selectedMode === "all-time"}
          title="View all multi-year certified statutory accounts"
        >
          <span>All-time</span>
        </button>

        <button
          type="button"
          className={`outbid-time-pill-btn ${selectedMode === "latest" ? "active" : ""}`}
          onClick={() => handleToggle("latest")}
          role="radio"
          aria-checked={selectedMode === "latest"}
          title={`Verified statutory annual accounts for FY ${latestYear}`}
        >
          <span className="outbid-time-live-dot" />
          <span>FY {latestYear} Filing</span>
        </button>

        <button
          type="button"
          className={`outbid-time-pill-btn ${selectedMode === "live" || activeView === "live" ? "active" : ""}`}
          onClick={() => handleToggle("live")}
          role="radio"
          aria-checked={selectedMode === "live" || activeView === "live"}
          title="Live submission stream and statutory quality flags"
        >
          <Activity size={11} className="outbid-time-live-icon" />
          <span>Live Registry</span>
        </button>
      </div>

      {/* Explanatory Period Grounding Caption */}
      <div className="outbid-time-caption">
        <span className="outbid-caption-dot" />
        <span>
          {selectedMode === "all-time"
            ? "Complete multi-year verified statutory accounts on file with Regnskapsregisteret."
            : selectedMode === "live" || activeView === "live"
            ? "Live registration events, data health monitors, and statutory submission log."
            : `Verified statutory accounts for FY ${latestYear} under Regnskapsloven (NGAAP) · Updated on official BRREG sync.`}
        </span>
      </div>
    </div>
  );
}
