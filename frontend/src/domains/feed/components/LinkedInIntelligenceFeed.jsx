import React, { useState } from "react";
import AnalystProfileCard from "./AnalystProfileCard";
import ResearchComposerCard from "./ResearchComposerCard";
import CompanyFeedCard from "./CompanyFeedCard";
import NorwayNewsCard from "./NorwayNewsCard";
import SponsoredNewsCard from "./SponsoredNewsCard";
import { LeaderboardRows } from "@/domains/leaderboard";
import {
  ChevronLeft, ChevronRight, SlidersHorizontal, LayoutList,
  Table as TableIcon, Filter, Layers, CheckCircle2, ShieldCheck
} from "lucide-react";

export default function LinkedInIntelligenceFeed({
  items = [],
  loading = false,
  totalCount = 0,
  page = 1,
  totalPages = 1,
  onPageChange,
  onSelectCompany,
  searchQuery = "",
  onSearchChange,
  rankingView = "latest_available",
  onRankingViewChange,
  accountScope = "entity",
  onAccountScopeChange,
  selectedCategory = "all",
  onCategoryChange,
  categories = [],
  stats = null,
  currentUser = null,
  onOpenProfile,
  onOpenAdvertise,
  onNavigateLeaderboard,
  onNavigateRecentFilings,
  onNavigateMap,
  onAskAI,
}) {
  const [viewMode, setViewMode] = useState("feed"); // 'feed' | 'table'

  return (
    <div className="linkedin-feed-layout">
      {/* ── 1. LEFT COLUMN (Profile & Shortcuts ~225px) ── */}
      <aside className="linkedin-left-rail" aria-label="Analyst Profile and Quick Statutory Shortcuts">
        <AnalystProfileCard
          currentUser={currentUser}
          stats={stats}
          onOpenProfile={onOpenProfile}
          onNavigateView={onNavigateLeaderboard}
        />
      </aside>

      {/* ── 2. CENTER COLUMN (Main Intelligence Stream ~580px) ── */}
      <main className="linkedin-center-stream" role="main">
        {/* Top Research Composer Card */}
        <ResearchComposerCard
          searchQuery={searchQuery}
          onSearchChange={onSearchChange}
          onNavigateLeaderboard={onNavigateLeaderboard}
          onNavigateRecentFilings={onNavigateRecentFilings}
          onNavigateMap={onNavigateMap}
          onAskAI={onAskAI}
        />

        {/* Stream Filter & Sorting Bar */}
        <div className="linkedin-card linkedin-stream-filter-bar">
          <div className="filter-bar-left">
            <span className="filter-sort-label">Sort by:</span>
            <div className="filter-sort-dropdown">
              <select
                className="linkedin-select-control"
                value={rankingView}
                onChange={(e) => onRankingViewChange?.(e.target.value)}
                aria-label="Ranking view"
              >
                <option value="latest_available">Top Revenue (Latest Verified)</option>
                <option value="common_year">Common Financial Year</option>
              </select>
            </div>

            <div className="filter-sort-dropdown">
              <select
                className="linkedin-select-control"
                value={accountScope}
                onChange={(e) => onAccountScopeChange?.(e.target.value)}
                aria-label="Accounting scope"
              >
                <option value="entity">Legal Entity (SELSKAP)</option>
                <option value="group">Consolidated Group (KONSERN)</option>
              </select>
            </div>
          </div>

          {/* View Mode Toggle: Feed vs Compact Table */}
          <div className="filter-bar-right">
            <div className="linkedin-view-toggle-group">
              <button
                type="button"
                className={`linkedin-toggle-btn ${viewMode === "feed" ? "active" : ""}`}
                onClick={() => setViewMode("feed")}
                title="LinkedIn Feed View"
                aria-label="Switch to feed view"
              >
                <LayoutList size={13} />
                <span>Feed</span>
              </button>
              <button
                type="button"
                className={`linkedin-toggle-btn ${viewMode === "table" ? "active" : ""}`}
                onClick={() => setViewMode("table")}
                title="Compact Table View"
                aria-label="Switch to table view"
              >
                <TableIcon size={13} />
                <span>Table</span>
              </button>
            </div>
          </div>
        </div>

        {/* Results Counter Banner */}
        <div className="linkedin-stream-meta-banner">
          <span>
            Displaying <strong>{items.length}</strong> of <strong>{totalCount}</strong> verified Norwegian enterprises
          </span>
          <span className="meta-brreg-chip">
            <ShieldCheck size={11} className="text-emerald" />
            <span>NGAAP Compliant</span>
          </span>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="linkedin-card linkedin-loading-state">
            <div className="status-dot-pulse" />
            <span>Retrieving statutory corporate intelligence from Regnskapsregisteret…</span>
          </div>
        )}

        {/* Empty State */}
        {!loading && items.length === 0 && (
          <div className="linkedin-card linkedin-empty-state">
            <p>No Norwegian enterprises matched the active filter criteria.</p>
          </div>
        )}

        {/* Main Stream: Feed View */}
        {!loading && viewMode === "feed" && (
          <div className="linkedin-feed-posts-stack">
            {items.map((company) => (
              <CompanyFeedCard
                key={company.org_number}
                item={company}
                onSelectCompany={onSelectCompany}
                onAskAI={onAskAI}
              />
            ))}
          </div>
        )}

        {/* Main Stream: Compact Table View */}
        {!loading && viewMode === "table" && (
          <div className="linkedin-card linkedin-table-wrapper">
            <LeaderboardRows
              items={items}
              loading={loading}
              page={page}
              totalPages={totalPages}
              totalCount={totalCount}
              onPageChange={onPageChange}
              onSelectCompany={onSelectCompany}
            />
          </div>
        )}

        {/* Bottom Pagination */}
        <div className="linkedin-card linkedin-pagination-card">
          <div className="linkedin-pagination-info">
            Page {page} of {totalPages} ({totalCount} total)
          </div>
          <div className="linkedin-pagination-actions">
            <button
              type="button"
              className="btn-linkedin-page"
              disabled={page <= 1}
              onClick={() => onPageChange?.(page - 1)}
              aria-label="Previous page"
            >
              <ChevronLeft size={13} />
              <span>Previous</span>
            </button>
            <button
              type="button"
              className="btn-linkedin-page"
              disabled={page >= totalPages}
              onClick={() => onPageChange?.(page + 1)}
              aria-label="Next page"
            >
              <span>Next</span>
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      </main>

      {/* ── 3. RIGHT COLUMN (News & Sponsored Cards ~310px) ── */}
      <aside className="linkedin-right-rail" aria-label="Norway Corporate News and Sponsored Placements">
        <NorwayNewsCard onSelectStory={onSelectCompany} />
        <SponsoredNewsCard onOpenAdvertise={onOpenAdvertise} />

        {/* Small Platform Copyright & Transparency Footer */}
        <div className="linkedin-mini-footer">
          <div className="footer-links-row">
            <span>Methodology</span> · <span>BRREG API</span> · <span>NGAAP</span> · <span>Privacy</span>
          </div>
          <div className="footer-copyright">
            Norway Intelligence Platform © {new Date().getFullYear()}
          </div>
        </div>
      </aside>
    </div>
  );
}
