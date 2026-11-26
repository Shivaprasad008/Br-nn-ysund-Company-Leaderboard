import React from "react";
import { Search, Trophy, FileText, Map, Sparkles } from "lucide-react";

export default function ResearchComposerCard({
  searchQuery = "",
  onSearchChange,
  onNavigateLeaderboard,
  onNavigateRecentFilings,
  onNavigateMap,
  onAskAI,
}) {
  return (
    <div className="linkedin-card linkedin-composer-card">
      {/* Top Search Pill Input */}
      <div className="linkedin-composer-top">
        <div className="linkedin-composer-avatar">
          <span>NO</span>
        </div>
        <div className="linkedin-composer-input-wrap">
          <Search size={14} className="linkedin-composer-search-icon" />
          <input
            type="text"
            className="linkedin-composer-input"
            placeholder="Search Norwegian enterprises by name, 9-digit org.nr, or municipality…"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Search companies"
          />
        </div>
      </div>

      {/* Action Buttons Row */}
      <div className="linkedin-composer-actions">
        <button
          type="button"
          className="linkedin-action-btn action-filings"
          onClick={onNavigateRecentFilings}
          title="Browse recently filed statutory accounts"
        >
          <FileText size={15} className="action-icon-blue" />
          <span>Annual Accounts</span>
        </button>

        <button
          type="button"
          className="linkedin-action-btn action-ranking"
          onClick={onNavigateLeaderboard}
          title="Explore top revenue leaderboard"
        >
          <Trophy size={15} className="action-icon-amber" />
          <span>Top Revenue</span>
        </button>

        <button
          type="button"
          className="linkedin-action-btn action-map"
          onClick={onNavigateMap}
          title="Explore interactive geographic map of Norway"
        >
          <Map size={15} className="action-icon-emerald" />
          <span>National Map</span>
        </button>

        <button
          type="button"
          className="linkedin-action-btn action-ai"
          onClick={() => onAskAI?.("Who are the top Norwegian companies by verified revenue?")}
          title="Query grounded AI assistant"
        >
          <Sparkles size={15} className="action-icon-purple" />
          <span>Ask AI Assistant</span>
        </button>
      </div>
    </div>
  );
}
