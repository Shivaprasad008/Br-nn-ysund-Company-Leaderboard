import React from "react";
import { Map, ArrowRight } from "lucide-react";

export default function LeaderboardActions({
  hasAddress,
  mapOpen,
  onToggleMap,
  onSelectCompany,
  companyName
}) {
  return (
    <div className="intel-col-actions">
      {hasAddress && (
        <button
          type="button"
          className={`btn-intel-map ${mapOpen ? "active" : ""}`}
          onClick={onToggleMap}
          title="Toggle registered location map"
          aria-label={`Toggle location map for ${companyName || "company"}`}
        >
          <Map size={11} aria-hidden="true" />
          <span>Map</span>
        </button>
      )}
      <button
        type="button"
        className="btn-intel-view"
        onClick={onSelectCompany}
        title="Open verified statutory intelligence profile"
        aria-label={`View financial profile for ${companyName || "company"}`}
      >
        <span>View</span>
        <ArrowRight size={11} aria-hidden="true" />
      </button>
    </div>
  );
}
