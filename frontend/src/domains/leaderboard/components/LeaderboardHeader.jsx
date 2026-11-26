import React from "react";
import { ShieldCheck } from "lucide-react";

export default function LeaderboardHeader({ hasActiveFilters, onReset, totalCount }) {
  return (
    <div className="leaderboard-section-header">
      <div className="leaderboard-title-group">
        <div className="leaderboard-title-row">
          <h2 className="leaderboard-title">Norway Enterprise Revenue Leaderboard</h2>
          <span className="leaderboard-verified-badge" title="Certified data from Brønnøysundregistrene">
            <ShieldCheck size={11} aria-hidden="true" />
            <span>BRREG CERTIFIED</span>
          </span>
        </div>
        <p className="leaderboard-subtitle">
          Certified statutory accounts &amp; enterprise benchmarks from Brønnøysundregistrene
        </p>
      </div>
      {hasActiveFilters && (
        <button
          type="button"
          className="btn btn-secondary btn-sm btn-reset-filters-top"
          onClick={onReset}
          title="Reset active filters"
        >
          Reset Filters
        </button>
      )}
    </div>
  );
}
