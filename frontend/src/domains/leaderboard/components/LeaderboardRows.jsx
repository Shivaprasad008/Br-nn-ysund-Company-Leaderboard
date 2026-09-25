import React, { useState, useCallback, useMemo } from "react";
import { formatCurrency } from "@/api";
import {
  ChevronLeft, ChevronRight, ArrowRight, Map,
  Copy, Check, TrendingUp, TrendingDown, Building2, MapPin
} from "lucide-react";
import { CompanySparkline } from "@/domains/companies";
import CompanyMapRow from "./CompanyMapRow";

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

// ─── 4. Compact Intelligence Row Module ─────────────────────────────────────
function LeaderboardRow({ item, onSelectCompany }) {
  const [mapOpen, setMapOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const identity = useMemo(
    () => getCompanyIdentity(item.org_number),
    [item.org_number]
  );

  const handleCopy = useCallback(
    (e) => {
      e.stopPropagation();
      navigator.clipboard.writeText(item.org_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    },
    [item.org_number]
  );

  const toggleMap = useCallback((e) => {
    e.stopPropagation();
    setMapOpen((v) => !v);
  }, []);

  const addressStr = [item.street_address, item.city, item.municipality]
    .filter(Boolean)
    .join(", ");

  const isProfitable =
    item.operating_profit !== null && item.operating_profit !== undefined
      ? item.operating_profit >= 0
      : null;

  return (
    <div className="intel-row-module-wrap">
      <div
        className="intel-row-module"
        onClick={() => onSelectCompany(item.org_number)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectCompany(item.org_number);
          }
        }}
        title={`Click to view financial intelligence for ${item.name}`}
      >
        {/* Left Company Identity Accent Strip */}
        <div
          className="intel-accent-strip"
          style={{ backgroundColor: identity.hex }}
          aria-hidden="true"
        />

        {/* 1. RANK */}
        <div className="intel-col-rank">
          <RankPill rank={item.rank} />
        </div>

        {/* 2. COMPANY IDENTITY */}
        <div className="intel-col-company">
          <CompanyIdentityBlock name={item.name} identity={identity} />
          <div className="intel-company-details">
            <div className="intel-company-name" title={item.name}>
              {item.name}
            </div>
            <div className="intel-company-meta">
              <span className="intel-org-code">{item.org_number}</span>
              <button
                type="button"
                className="intel-copy-btn"
                onClick={handleCopy}
                title="Copy organization number"
                aria-label="Copy organization number"
              >
                {copied ? (
                  <Check size={10} color="#16A34A" />
                ) : (
                  <Copy size={10} />
                )}
              </button>
              <span className="intel-meta-sep">·</span>
              <span className="intel-form-badge">{item.org_form_code || "AS"}</span>
            </div>
          </div>
        </div>

        {/* 3. SECTOR & LOCATION */}
        <div className="intel-col-meta">
          <div className="intel-sector-text" title={item.category_name || "General Business"}>
            {item.category_name || "General Business"}
          </div>
          <div className="intel-location-text" title={item.city || item.municipality || "Norway"}>
            <MapPin size={9} aria-hidden="true" />
            <span>{(item.city || item.municipality || "Norge").toUpperCase()}</span>
          </div>
        </div>

        {/* 4. REVENUE (Primary Financial Value: 15-17px) */}
        <div className="intel-col-revenue">
          <div className="intel-rev-value">
            {formatCurrency(item.revenue, item.currency)}
          </div>
          <div className="intel-rev-fy">
            FY {item.financial_year || "2025"}
          </div>
        </div>

        {/* 5. PROFIT / MARGIN (Compact Secondary Metric) */}
        <div className="intel-col-profit">
          {item.operating_profit !== null && item.operating_profit !== undefined ? (
            <>
              <div className={`intel-profit-value ${isProfitable ? "pos" : "neg"}`}>
                {isProfitable ? "+" : ""}
                {formatCurrency(item.operating_profit, item.currency)}
              </div>
              {item.operating_margin_pct !== null && item.operating_margin_pct !== undefined ? (
                <div className={`intel-margin-value ${isProfitable ? "pos" : "neg"}`}>
                  {isProfitable ? "+" : ""}{Number(item.operating_margin_pct).toFixed(1)}%
                </div>
              ) : (
                <div className="intel-margin-value muted">—</div>
              )}
            </>
          ) : (
            <span className="intel-empty-val">—</span>
          )}
        </div>

        {/* 6. EMPLOYEES */}
        <div className="intel-col-employees">
          <span className="intel-emp-count">
            {item.employee_count ? item.employee_count.toLocaleString() : "—"}
          </span>
          <span className="intel-emp-label">emp</span>
        </div>

        {/* 7. PERFORMANCE TREND & REAL SPARKLINE */}
        <div className="intel-col-trend">
          <CompanySparkline
            orgNumber={item.org_number}
            operatingProfit={item.operating_profit}
            marginPct={item.operating_margin_pct}
          />
        </div>

        {/* 8. ACTIONS: [Map] [View →] (28-32px Height) */}
        <div className="intel-col-actions">
          {addressStr && (
            <button
              type="button"
              className={`btn-intel-map ${mapOpen ? "active" : ""}`}
              onClick={toggleMap}
              title="Toggle company location map"
              aria-label="Toggle company location map"
            >
              <Map size={11} aria-hidden="true" />
              <span>Map</span>
            </button>
          )}
          <button
            type="button"
            className="btn-intel-view"
            onClick={(e) => {
              e.stopPropagation();
              onSelectCompany(item.org_number);
            }}
            title="Open comprehensive financial profile"
            aria-label={`View financial profile for ${item.name}`}
          >
            <span>View</span>
            <ArrowRight size={11} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Expandable Inline Map Drawer */}
      {mapOpen && (
        <div className="intel-map-drawer" onClick={(e) => e.stopPropagation()}>
          <div className="intel-map-drawer-header">
            <div>
              <span className="intel-drawer-company-name">{item.name}</span>
              <span className="intel-drawer-address"> — {addressStr || "Norway"}</span>
            </div>
            <button
              type="button"
              className="intel-drawer-close"
              onClick={() => setMapOpen(false)}
              aria-label="Close map"
            >
              ✕
            </button>
          </div>
          <CompanyMapRow
            address={addressStr}
            companyName={item.name}
            revenue={item.revenue}
            currency={item.currency}
            orgNumber={item.org_number}
            rank={item.rank}
            profitable={item.operating_profit === null ? null : item.operating_profit >= 0}
          />
        </div>
      )}
    </div>
  );
}

// ─── 5. Main Redesigned Leaderboard Terminal Component ───────────────────────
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
      {/* Sleek Terminal Column Header */}
      <div className="intel-terminal-header-row">
        <div className="intel-col-rank">#</div>
        <div className="intel-col-company">COMPANY IDENTITY</div>
        <div className="intel-col-meta">SECTOR & LOCATION</div>
        <div className="intel-col-revenue">ANNUAL REVENUE</div>
        <div className="intel-col-profit">PROFIT / MARGIN</div>
        <div className="intel-col-employees">EMPLOYEES</div>
        <div className="intel-col-trend">TREND & SPARKLINE</div>
        <div className="intel-col-actions">ACTIONS</div>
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
