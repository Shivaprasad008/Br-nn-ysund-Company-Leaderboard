import React, { useState, useCallback, useMemo } from "react";
import { formatCurrency } from "@/api";
import {
  ChevronLeft, ChevronRight, ArrowRight, Map,
  Copy, Check, TrendingUp, TrendingDown, Building2, MapPin
} from "lucide-react";
import { CompanySparkline } from "@/domains/companies";
import CompanyMapRow from "./CompanyMapRow";
import LeaderboardRow from "./LeaderboardRow";

// ─── 1. Controlled Deterministic Company Identity System ─────────────────────
// Deterministic 8-color enterprise palette mapped via organization number.
export const COMPANY_PALETTE = [
  { name: "Blue",   hex: "#2563EB", bgSubtle: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8", darkHex: "#3B82F6" },
  { name: "Purple", hex: "#7C3AED", bgSubtle: "#F5F3FF", border: "#DDD6FE", text: "#6D28D9", darkHex: "#8B5CF6" },
  { name: "Green",  hex: "#059669", bgSubtle: "#ECFDF5", border: "#A7F3D0", text: "#047857", darkHex: "#10B981" },
  { name: "Orange", hex: "#EA580C", bgSubtle: "#FFF7ED", border: "#FED7AA", text: "#C2410C", darkHex: "#F97316" },
  { name: "Pink",   hex: "#DB2777", bgSubtle: "#FDF2F8", border: "#FBCFE8", text: "#BE185D", darkHex: "#EC4899" },
  { name: "Teal",   hex: "#0D9488", bgSubtle: "#F0FDFA", border: "#99F6E4", text: "#0F766E", darkHex: "#14B8A6" },
  { name: "Indigo", hex: "#4F46E5", bgSubtle: "#EEF2FF", border: "#C7D2FE", text: "#4338CA", darkHex: "#6366F1" },
  { name: "Cyan",   hex: "#0891B2", bgSubtle: "#ECFEFF", border: "#A5F3FC", text: "#0E7490", darkHex: "#06B6D4" },
];

export function getCompanyIdentity(orgNumber) {
  if (!orgNumber) return COMPANY_PALETTE[0];
  const digits = String(orgNumber).replace(/\D/g, "");
  let hash = 0;
  for (let i = 0; i < digits.length; i++) {
    hash = (hash * 31 + digits.charCodeAt(i)) >>> 0;
  }
  return COMPANY_PALETTE[hash % COMPANY_PALETTE.length];
}

// ─── 2. Compact Modern Rank Indicator ───────────────────────────────────────
function RankPill({ rank }) {
  const formatted = rank < 10 ? `#0${rank}` : `#${rank}`;
  let modifier = "rank-neutral";
  if (rank === 1) modifier = "rank-top1";
  else if (rank === 2) modifier = "rank-top2";
  else if (rank === 3) modifier = "rank-top3";

  return (
    <div className={`intel-rank-badge ${modifier}`} title={`Rank ${formatted}`}>
      <span className="rank-text">{formatted}</span>
    </div>
  );
}

// ─── 3. Deterministic 28-30px Company Avatar ────────────────────────────────
function CompanyIdentityBlock({ name, identity }) {
  const initials = useMemo(() => {
    if (!name) return "?";
    return name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  }, [name]);

  return (
    <div
      className="intel-avatar-box"
      style={{
        backgroundColor: identity.hex,
        borderColor: identity.border,
      }}
      title={name}
      aria-hidden="true"
    >
      <span className="intel-avatar-initials">{initials}</span>
    </div>
  );
}

// ─── 4. Main Redesigned Leaderboard Terminal Component ───────────────────────
export default function LeaderboardRows({
  items = [],
  loading,
  page,
  totalPages,
  totalCount,
  onPageChange,
  onSelectCompany,
}) {
  if (loading) {
    return (
      <div className="intel-terminal-state">
        <div className="status-dot-pulse" />
        <span>Loading verified Brønnøysund accounts & intelligence…</span>
      </div>
    );
  }

  if (!loading && items.length === 0) {
    return (
      <div className="intel-terminal-state">
        <span>No certified enterprises match your selected filter criteria.</span>
      </div>
    );
  }

  return (
    <div className="intel-terminal-surface">
      {/* Sleek Terminal Column Header (Exact 7-Column Grid) */}
      <div className="intel-terminal-header-row">
        <div className="intel-col-rank">#</div>
        <div className="intel-col-company">COMPANY</div>
        <div className="intel-col-meta">INDUSTRY & LOCATION</div>
        <div className="intel-col-revenue">REVENUE</div>
        <div className="intel-col-growth">GROWTH / MARGIN</div>
        <div className="intel-col-employees">STAFF</div>
        <div className="intel-col-action"></div>
      </div>

      {/* Modern High-Density Intelligence Rows */}
      <div className="intel-rows-container">
        {items.map((item, index) => (
          <LeaderboardRow
            key={item.org_number}
            item={item}
            onSelectCompany={onSelectCompany}
          />
        ))}
      </div>

      {/* Compact Pagination Bar (30-34px) */}
      <div className="intel-pagination-bar">
        <div className="intel-pagination-label">
          Showing <strong>{items.length}</strong> of <strong>{totalCount}</strong> ranked companies
        </div>

        <div className="intel-pagination-controls">
          <button
            type="button"
            className="btn-intel-page"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
          >
            <ChevronLeft size={12} aria-hidden="true" />
            <span>Prev</span>
          </button>

          <span className="intel-page-indicator">
            Page {page} of {totalPages}
          </span>

          <button
            type="button"
            className="btn-intel-page"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
          >
            <span>Next</span>
            <ChevronRight size={12} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
